export interface ThermalBitmap {
  width: number;
  height: number;
  // Grayscale values from 0 (black) to 255 (white)
  pixels: Uint8Array;
}
