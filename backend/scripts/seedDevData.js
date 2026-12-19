import mongoose from "mongoose";
import User from "../models/user.js";
import Product from "../models/product.js";

const DEV_URI = process.env.DEV_MONGO_URI || "mongodb://127.0.0.1:27017/karigari_dev";

function assertLocalDevUri(uri) {
  let parsed;
  try {
    parsed = new URL(uri);
  } catch {
    throw new Error("Invalid DEV_MONGO_URI");
  }
  if (parsed.protocol !== "mongodb:" || parsed.pathname !== "/karigari_dev" || parsed.search || parsed.hash ||
      parsed.username || parsed.password || !["127.0.0.1", "localhost"].includes(parsed.hostname)) {
    throw new Error("Refusing to seed non-local database. Use mongodb://127.0.0.1:27017/karigari_dev only.");
  }
}

assertLocalDevUri(DEV_URI);
if (process.env.APP_ENV && process.env.APP_ENV !== "development") throw new Error("Local development only.");
const { DEV_BUYER_PASSWORD: buyerPassword, DEV_ADMIN_PASSWORD: adminPassword } = process.env;
if (!buyerPassword || !adminPassword || buyerPassword === adminPassword ||
    Math.min(buyerPassword.length,adminPassword.length) < 12) {
  throw new Error("Set distinct temporary DEV_BUYER_PASSWORD and DEV_ADMIN_PASSWORD in the local process.");
}
await mongoose.connect(DEV_URI, { serverSelectionTimeoutMS: 3000 });

try {
  const products = [
    {
      name: "Dev Sunflower Keychain",
      price: 499,
      description: "Synthetic dev fixture item (2 units = ₹998 to test ₹70 shipping).",
      category: "Keychains",
      brand: "Karigari",
      countInStock: 10,
      image: "/productImg/Sunflower.jpeg",
    },
    {
      name: "Dev Crochet Bag Charm",
      price: 999,
      description: "Synthetic dev fixture item (₹999 exact free-shipping threshold).",
      category: "Bag Charm",
      brand: "Karigari",
      countInStock: 10,
      image: "/productImg/Sunflower2.jpeg",
    },
    {
      name: "Dev Crochet Gift Hamper",
      price: 1000,
      description: "Synthetic dev fixture item (₹1,000 above free-shipping threshold).",
      category: "Purse",
      brand: "Karigari",
      countInStock: 10,
      image: "/productImg/CherryClip.jpeg",
    },
    {
      name: "Dev Limited Coaster",
      price: 350,
      description: "Synthetic dev fixture item (stock 1 for concurrency/expiry testing).",
      category: "Flower Pot",
      brand: "Karigari",
      countInStock: 1,
      image: "/productImg/Sunflower.jpeg",
    },
  ];

  for (const item of products) {
    await Product.findOneAndUpdate(
      { name: item.name },
      { $set: item },
      { upsert: true, returnDocument: "after", runValidators: true }
    );
  }

  let buyer = await User.findOne({ email: "dev.buyer@karigari.local" });
  if (!buyer) {
    buyer = await User.create({
      name: "Dev Test Buyer",
      email: "dev.buyer@karigari.local",
      password: buyerPassword,
      isAdmin: false,
      phone: "9876543210",
      address: "12 MG Road",
      city: "Indore",
      state: "Madhya Pradesh",
      postalCode: "452001",
      country: "India",
    });
  }

  let adminUser = await User.findOne({ email: "dev.admin@karigari.local" });
  if (!adminUser) {
    adminUser = await User.create({
      name: "Dev Test Admin",
      email: "dev.admin@karigari.local",
      password: adminPassword,
      isAdmin: true,
    });
  }

  console.log(
    JSON.stringify({
      database: mongoose.connection.name,
      productsCount: await Product.countDocuments(),
      buyerEmail: buyer.email,
      adminEmail: adminUser.email,
    })
  );
} finally {
  await mongoose.disconnect();
}
