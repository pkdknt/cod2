import { Schema, Document, model, models } from 'mongoose';

export interface IDeviceSession extends Document {
  sessionId: string;
  code: string;
  label?: string;
  ip?: string;
  userAgent?: string;
  lastActiveAt: Date;
  expiresAt: Date;
  revoked: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const DeviceSessionSchema = new Schema<IDeviceSession>(
  {
    sessionId: { type: String, required: true, unique: true },
    code: { type: String, required: true },
    label: { type: String, default: '' },
    ip: { type: String, default: '' },
    userAgent: { type: String, default: '' },
    lastActiveAt: { type: Date, default: () => new Date() },
    expiresAt: { type: Date, required: true },
    revoked: { type: Boolean, default: false },
  },
  { timestamps: true, autoIndex: false }
);

export default models.DeviceSession || model<IDeviceSession>('DeviceSession', DeviceSessionSchema);
