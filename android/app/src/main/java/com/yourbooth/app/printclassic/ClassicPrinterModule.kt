package com.yourbooth.app.printclassic

import android.Manifest
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothSocket
import android.content.pm.PackageManager
import android.os.Build
import android.util.Base64
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import java.io.IOException
import java.io.OutputStream
import java.util.UUID
import java.util.concurrent.ExecutorService
import java.util.concurrent.Executors

class ClassicPrinterModule(private val reactContext: ReactApplicationContext) : ReactContextBaseJavaModule(reactContext) {

  private val ioExecutor: ExecutorService = Executors.newSingleThreadExecutor()
  private val socketLock = Any()

  @Volatile
  private var socket: BluetoothSocket? = null

  @Volatile
  private var outputStream: OutputStream? = null

  @Volatile
  private var connectedAddress: String? = null

  override fun getName(): String = "ClassicPrinterModule"

  override fun invalidate() {
    disconnectInternal()
    ioExecutor.shutdownNow()
    super.invalidate()
  }

  @ReactMethod
  fun isAvailable(promise: Promise) {
    promise.resolve(BluetoothAdapter.getDefaultAdapter() != null)
  }

  @ReactMethod
  fun getConnectedAddress(promise: Promise) {
    promise.resolve(connectedAddress)
  }

  @ReactMethod
  fun getBondedDevices(promise: Promise) {
    ioExecutor.execute {
      try {
        val adapter = requireBluetoothAdapter()
        ensureAdapterEnabled(adapter)
        ensureBluetoothConnectPermission()

        val result = Arguments.createArray()
        val bondedDevices = adapter.bondedDevices.orEmpty().sortedBy { device ->
          val name = device.name?.trim().orEmpty()
          if (name.isNotEmpty()) name else device.address
        }

        for (device in bondedDevices) {
          val entry = Arguments.createMap()
          entry.putString("address", device.address)
          entry.putString("name", device.name?.trim()?.ifEmpty { "Unnamed device" } ?: "Unnamed device")
          entry.putBoolean("bonded", device.bondState == BluetoothDevice.BOND_BONDED)
          result.pushMap(entry)
        }

        promise.resolve(result)
      } catch (error: Throwable) {
        rejectPromise(promise, error)
      }
    }
  }

  @ReactMethod
  fun connect(address: String, uuid: String?, channel: Double?, promise: Promise) {
    ioExecutor.execute {
      try {
        val adapter = requireBluetoothAdapter()
        ensureAdapterEnabled(adapter)
        ensureBluetoothConnectPermission()

        val device = try {
          adapter.getRemoteDevice(address)
        } catch (error: IllegalArgumentException) {
          throw IllegalArgumentException("Invalid Bluetooth device address: $address", error)
        }

        cancelDiscoveryIfPermitted(adapter)
        disconnectInternal()

        val resolvedUuid = resolveUuid(uuid)
        val resolvedChannel = channel?.toInt()?.takeIf { it > 0 }
        val nextSocket = openSocket(device, resolvedUuid, resolvedChannel)
        val nextOutputStream = nextSocket.outputStream

        synchronized(socketLock) {
          socket = nextSocket
          outputStream = nextOutputStream
          connectedAddress = device.address
        }

        val result = Arguments.createMap()
        result.putString("address", device.address)
        result.putString("name", device.name?.trim()?.ifEmpty { "Unnamed device" } ?: "Unnamed device")
        result.putString("uuid", resolvedUuid.toString())
        if (resolvedChannel != null) {
          result.putInt("channel", resolvedChannel)
        }

        promise.resolve(result)
      } catch (error: Throwable) {
        disconnectInternal()
        rejectPromise(promise, error)
      }
    }
  }

  @ReactMethod
  fun disconnect(promise: Promise) {
    ioExecutor.execute {
      try {
        disconnectInternal()
        promise.resolve(null)
      } catch (error: Throwable) {
        rejectPromise(promise, error)
      }
    }
  }

  @ReactMethod
  fun write(payloadBase64: String, promise: Promise) {
    ioExecutor.execute {
      try {
        val bytes = Base64.decode(payloadBase64, Base64.DEFAULT)
        val targetOutputStream = synchronized(socketLock) {
          outputStream
        } ?: throw IllegalStateException("No connected Bluetooth Classic printer.")

        targetOutputStream.write(bytes)
        targetOutputStream.flush()
        promise.resolve(null)
      } catch (error: Throwable) {
        rejectPromise(promise, error)
      }
    }
  }

  private fun openSocket(device: BluetoothDevice, uuid: UUID, channel: Int?): BluetoothSocket {
    val attempts = mutableListOf<Pair<String, () -> BluetoothSocket>>()

    if (channel != null) {
      attempts += "rfcomm_channel_$channel" to { createRfcommSocketByChannel(device, channel) }
    }

    attempts += "spp_secure" to { device.createRfcommSocketToServiceRecord(uuid) }
    attempts += "spp_insecure" to { device.createInsecureRfcommSocketToServiceRecord(uuid) }

    if (channel == null) {
      attempts += "rfcomm_channel_1" to { createRfcommSocketByChannel(device, 1) }
    }

    var lastError: Throwable? = null

    for ((_, factory) in attempts) {
      var candidate: BluetoothSocket? = null
      try {
        candidate = factory()
        candidate.connect()
        return candidate
      } catch (error: Throwable) {
        lastError = error
        candidate?.safeClose()
      }
    }

    val message = buildString {
      append("Unable to connect to Bluetooth printer ${device.address}")
      if (!lastError?.message.isNullOrBlank()) {
        append(": ")
        append(lastError?.message)
      }
    }
    throw IOException(message, lastError)
  }

  private fun createRfcommSocketByChannel(device: BluetoothDevice, channel: Int): BluetoothSocket {
    val method = device.javaClass.getMethod("createRfcommSocket", Int::class.javaPrimitiveType)
    return method.invoke(device, channel) as BluetoothSocket
  }

  private fun requireBluetoothAdapter(): BluetoothAdapter {
    return BluetoothAdapter.getDefaultAdapter()
      ?: throw IllegalStateException("Bluetooth adapter is unavailable on this device.")
  }

  private fun ensureAdapterEnabled(adapter: BluetoothAdapter) {
    if (!adapter.isEnabled) {
      throw IllegalStateException("Bluetooth is OFF. Turn it on and try again.")
    }
  }

  private fun ensureBluetoothConnectPermission() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
      return
    }

    val isGranted = reactContext.checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT) ==
      PackageManager.PERMISSION_GRANTED

    if (!isGranted) {
      throw SecurityException("BLUETOOTH_CONNECT permission is required.")
    }
  }

  private fun cancelDiscoveryIfPermitted(adapter: BluetoothAdapter) {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      val hasScanPermission =
        reactContext.checkSelfPermission(Manifest.permission.BLUETOOTH_SCAN) == PackageManager.PERMISSION_GRANTED
      if (!hasScanPermission) {
        return
      }
    }

    try {
      adapter.cancelDiscovery()
    } catch (_: SecurityException) {
      // If the runtime unexpectedly revokes scan permission, continue without cancelDiscovery.
    }
  }

  private fun resolveUuid(uuid: String?): UUID {
    if (uuid.isNullOrBlank()) {
      return DEFAULT_SPP_UUID
    }

    return try {
      UUID.fromString(uuid.trim())
    } catch (error: IllegalArgumentException) {
      throw IllegalArgumentException("Invalid Bluetooth UUID: $uuid", error)
    }
  }

  private fun disconnectInternal() {
    synchronized(socketLock) {
      outputStream.safeClose()
      socket.safeClose()
      outputStream = null
      socket = null
      connectedAddress = null
    }
  }

  private fun OutputStream?.safeClose() {
    try {
      this?.close()
    } catch (_: IOException) {
      // no-op
    }
  }

  private fun BluetoothSocket?.safeClose() {
    try {
      this?.close()
    } catch (_: IOException) {
      // no-op
    }
  }

  private fun rejectPromise(promise: Promise, error: Throwable) {
    when (error) {
      is SecurityException -> promise.reject("E_PERMISSION", error.message, error)
      is IllegalArgumentException -> promise.reject("E_INVALID_ARGUMENT", error.message, error)
      is IllegalStateException -> promise.reject("E_STATE", error.message, error)
      is IOException -> promise.reject("E_IO", error.message, error)
      else -> promise.reject("E_UNKNOWN", error.message, error)
    }
  }

  companion object {
    private val DEFAULT_SPP_UUID: UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB")
  }
}
