export interface UploadJob {
  id: string;
  stripUri: string;
  timelapseUri?: string;
  attempts: number;
  createdAt: number;
  expiresAt: number;
}

export interface PresignResponse {
  uploadUrl: string;
  key: string;
  expiresIn: number;
}

export interface ConfirmUploadResponse {
  shortUrl: string;
  qrPayload: string;
}
