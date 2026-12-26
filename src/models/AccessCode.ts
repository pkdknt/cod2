import { Schema, Document, model, models } from 'mongoose';

export interface IAccessCode extends Document {
  code: string;
  label?: string;
  usedCount: number;
  maxUses: number;
  expiresAt: Date;
  revoked: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const AccessCodeSchema = new Schema<IAccessCode>(
  {
    code: { type: String, required: true, unique: true },
    label: { type: String, default: '' },
    usedCount: { type: Number, default: 0 },
    maxUses: { type: Number, default: 1 },
    expiresAt: { type: Date, required: true },
    revoked: { type: Boolean, default: false },
  },
  { timestamps: true, autoIndex: false }
);

export default models.AccessCode || model<IAccessCode>('AccessCode', AccessCodeSchema);
