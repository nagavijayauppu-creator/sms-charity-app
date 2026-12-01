import mongoose from 'mongoose';

const programSchema = new mongoose.Schema(
  {
    programId: {
  type: String,
  required: true,
  unique: true
},
    programName: {
      type: String,
      required: true,
      trim: true
    },

    description: {
      type: String,
      required: true,
      trim: true
    },

    objectives: [{
      type: String,
      trim: true
    }],

    startDate: {
      type: Date,
      required: true
    },

    endDate: {
      type: Date,
      required: true
    },

    location: {
      type: String,
      required: true,
      trim: true
    },

    budget: {
      type: Number,
      required: true,
      min: 0
    },

    allocatedAmount: {
      type: Number,
      default: 0,
      min: 0
    },

    workflowState: {
      type: String,
      enum: ['under_verification', 'verified', 'closed']
    },

    creationRequestId: { type: String, unique: true, sparse: true, select: false },
    workflowRevision: { type: Number, default: 0, select: false },
    verificationBudgetApplied: { type: Boolean, select: false },

    pendingAllocations: [{
      donation: { type: mongoose.Schema.Types.ObjectId, ref: 'Donation', required: true },
      allocatedAmount: { type: Number, required: true, min: 0.01 }
    }],

    media: [{
      fileName: { type: String, required: true },
      title: { type: String, trim: true, maxlength: 120 },
      description: { type: String, trim: true, maxlength: 500 },
      fileUrl: { type: String, required: true },
  cloudinaryPublicId: { type: String, required: true },
  resourceType: {
    type: String,
    enum: ['image', 'video'],
    required: true
  },

      mimeType: { type: String, required: true },
      fileSize: { type: Number, required: true }
    }],

    status: {
      type: String,
      enum: ['planned', 'active', 'completed', 'archived'],
      default: 'planned'
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    }
  },
  { timestamps: true, optimisticConcurrency: true }
);

const Program = mongoose.model('Program', programSchema);

export default Program;
