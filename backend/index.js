require("dotenv").config();
const port = 4000;
const express = require("express");
const app = express();
const mongoose = require("mongoose");
const multer = require("multer");
const cors = require("cors");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcrypt");
const cloudinary = require("cloudinary").v2;
const { CloudinaryStorage } = require("multer-storage-cloudinary");

// ---------------- Middleware ----------------
app.use(express.json());
app.use(cors());

// ---------------- Database Connection ----------------
// MongoDB
mongoose.connect(process.env.MONGO_URI)
.then(() => console.log("✅ MongoDB Connected"))
.catch(err => console.error("❌ MongoDB Connection Error:", err));

// Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

// ---------------- Cloudinary Config ----------------
cloudinary.config({
  cloud_name: "your_cloud_name", // replace with your Cloudinary cloud name
  api_key: "your_api_key",       // replace with your API key
  api_secret: "your_api_secret", // replace with your API secret
});

// ---------------- Multer Cloudinary Storage ----------------
const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: "ecommerce", // folder name in cloudinary
    allowed_formats: ["jpg", "jpeg", "png"],
  },
});

const upload = multer({ storage });

// ---------------- Models ----------------
const Product = require("./models/Product");
const Users = require("./models/User");

// ---------------- Routes ----------------

// Upload product image to Cloudinary
app.post("/upload", upload.single("image"), (req, res) => {
  if (!req.file || !req.file.path) {
    return res.status(400).json({ success: false, message: "No image uploaded" });
  }
  res.json({
    success: true,
    image_url: req.file.path, // Cloudinary URL
  });
});

// Add product (save Cloudinary URL in DB)
// Upload product image to Cloudinary
app.post("/upload", upload.single("image"), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "No file uploaded" });
    }

    console.log("👉 Uploaded Image:", req.file);

    res.json({
      success: true,
      image_url: req.file.path, // Cloudinary gives you this URL
    });
  } catch (err) {
    console.error("❌ Error in /upload:", err);
    res.status(500).json({ success: false, error: err.message });
  }
});


// Remove product
app.post("/removeproduct", async (req, res) => {
  try {
    const removed = await Product.findOneAndDelete({ id: req.body.id });
    if (removed) {
      res.json({ success: true, message: "Product removed", removed });
    } else {
      res.json({ success: false, message: "Product not found" });
    }
  } catch (err) {
    console.error("Error removing product:", err);
    res.status(500).json({ success: false, message: "Failed to remove product" });
  }
});

// Get all products
app.get("/allproducts", async (req, res) => {
  try {
    let products = await Product.find({});
    res.json(products);
  } catch (err) {
    console.error("Error fetching products:", err);
    res.status(500).json({ success: false, message: "Failed to fetch products" });
  }
});

// Signup
app.post("/signup", async (req, res) => {
  try {
    let check = await Users.findOne({ email: req.body.email });
    if (check) {
      return res.status(400).json({ success: false, errors: "User already exists" });
    }

    let cart = {};
    for (let i = 0; i < 300; i++) cart[i] = 0;

    const hashedPassword = await bcrypt.hash(req.body.password, 10);

    const user = new Users({
      name: req.body.username,
      email: req.body.email,
      password: hashedPassword,
      cartData: cart,
    });

    await user.save();

    const data = { user: { id: user.id } };
    const token = jwt.sign(data, "secret_ecom");

    res.json({ success: true, token });
  } catch (err) {
    console.error("Error in signup:", err);
    res.status(500).json({ success: false, message: "Signup failed" });
  }
});

// Login
app.post("/login", async (req, res) => {
  try {
    let user = await Users.findOne({ email: req.body.email });
    if (!user) {
      return res.json({ success: false, errors: "Wrong Email Id" });
    }

    const passCompare = await bcrypt.compare(req.body.password, user.password);
    if (!passCompare) {
      return res.json({ success: false, errors: "Wrong Password" });
    }

    const data = { user: { id: user.id } };
    const token = jwt.sign(data, "secret_ecom");

    res.json({ success: true, token });
  } catch (err) {
    console.error("Error in login:", err);
    res.status(500).json({ success: false, message: "Login failed" });
  }
});

// New collections (latest 8 products, excluding first one)
app.get("/newcollections", async (req, res) => {
  try {
    let products = await Product.find({});
    let newcollection = products.slice(1).slice(-8);

    // Ensure image exists
    newcollection = newcollection.map(item => ({
      ...item._doc,
      image: item.image || "https://via.placeholder.com/300?text=No+Image",
    }));

    console.log("✅ NewCollection Fetched");
    res.json(newcollection);
  } catch (err) {
    console.error("Error fetching newcollections:", err);
    res.status(500).json({ success: false, message: "Failed to fetch new collections" });
  }
});

// Popular in women
app.get("/popularinwomen", async (req, res) => {
  try {
    let products = await Product.find({ category: "women" });
    let popular = products.slice(0, 4);
    res.json(popular);
  } catch (err) {
    console.error("Error fetching popular in women:", err);
    res.status(500).json({ success: false, message: "Failed to fetch popular products" });
  }
});

// ---------------- Start Server ----------------
app.listen(port, (err) => {
  if (err) console.log("Error: " + err);
  else console.log("👉 Request Body:", JSON.stringify(req.body, null, 2));

});
