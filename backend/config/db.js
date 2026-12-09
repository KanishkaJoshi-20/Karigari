import mongoose from "mongoose";

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB connected");
  } catch {
    console.error("MongoDB connection failed. Check the deployment database settings.");
    process.exit(1);
  }
};

export default connectDB;
