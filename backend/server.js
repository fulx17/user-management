const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Kết nối MongoDB
mongoose
    .connect(process.env.MONGODB_URI)
    .then(() => console.log("Connected to MongoDB"))
    .catch((err) => console.error("MongoDB Error:", err));

// Tạo Schema
const UserSchema = new mongoose.Schema({
    name: {
        type: String,
        required: true,
        trim: true
    },
    email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        trim: true,
        match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    },
    age: {
        type: Number,
        validate: {
            validator: function(value) {
                return value == null || Number.isInteger(value);
            },
            message: "Tuổi phải là số nguyên"
        }
    },
    address: {
        type: String,
        trim: true
    }
});

const User = mongoose.model("User", UserSchema);

// GET: Lấy danh sách user
app.get("/api/users", async (req, res) => {
    try {
        // Giới hạn page >= 1 và limit từ 1 đến 100
        const page = Math.max(1, parseInt(req.query.page, 10) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 5));
        const search = (req.query.search || "").trim();

        // Tạo query filter cho search
        const filter = search
            ? {
                $or: [
                    { name: { $regex: search, $options: "i" } },
                    { email: { $regex: search, $options: "i" } },
                    { address: { $regex: search, $options: "i" } }
                ]
            }
            : {};

        // Tính skip
        const skip = (page - 1) * limit;

        // Thực hiện hai truy vấn song song
        const [users, total] = await Promise.all([
            User.find(filter).skip(skip).limit(limit),
            User.countDocuments(filter)
        ]);

        const totalPages = Math.ceil(total / limit);

        res.json({
            page,
            limit,
            total,
            totalPages,
            data: users
        });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// POST: Thêm user mới
app.post("/api/users", async (req, res) => {
    try {
        const { name, age, email, address } = req.body;

        // Kiểm tra tuổi là số nguyên
        if (age != null && !Number.isInteger(age)) {
            return res.status(400).json({
                error: "Tuổi phải là số nguyên"
            });
        }

        // Tạo user mới
        const newUser = await User.create({
            name,
            age,
            email,
            address
        });

        res.status(201).json({
            message: "Tạo người dùng thành công",
            data: newUser
        });
    } catch (err) {
        // Kiểm tra email trùng lặp
        if (err.code === 11000) {
            return res.status(409).json({
                error: "Email đã tồn tại"
            });
        }

        res.status(400).json({ error: err.message });
    }
});

// PUT: Cập nhật user
app.put("/api/users/:id", async (req, res) => {
    try {
        const { id } = req.params;

        // Kiểm tra ID hợp lệ
        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({
                error: "ID không hợp lệ"
            });
        }

        const { name, age, email, address } = req.body;

        // Kiểm tra tuổi là số nguyên
        if (age != null && !Number.isInteger(age)) {
            return res.status(400).json({
                error: "Tuổi phải là số nguyên"
            });
        }

        // Chỉ cập nhật các trường được truyền vào
        const updateData = {};

        if (name != null) updateData.name = name;
        if (age != null) updateData.age = age;
        if (email != null) updateData.email = email;
        if (address != null) updateData.address = address;

        const updatedUser = await User.findByIdAndUpdate(
            id,
            { $set: updateData },
            { new: true, runValidators: true }
        );

        if (!updatedUser) {
            return res.status(404).json({
                error: "Không tìm thấy người dùng"
            });
        }

        res.json({
            message: "Cập nhật người dùng thành công",
            data: updatedUser
        });
    } catch (err) {
        // Kiểm tra email trùng lặp
        if (err.code === 11000) {
            return res.status(409).json({
                error: "Email đã tồn tại"
            });
        }

        res.status(400).json({ error: err.message });
    }
});

// DELETE: Xóa user
app.delete("/api/users/:id", async (req, res) => {
    try {
        const { id } = req.params;

        // Kiểm tra ID hợp lệ trước khi xóa
        if (!mongoose.isObjectIdOrHexString(id)) {
            return res.status(400).json({
                error: "ID không hợp lệ"
            });
        }

        const deletedUser = await User.findByIdAndDelete(id);

        if (!deletedUser) {
            return res.status(404).json({
                error: "Không tìm thấy người dùng"
            });
        }

        res.json({
            message: "Xóa người dùng thành công"
        });
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

// Start server
app.listen(3001, () => {
    console.log("Server running on http://localhost:3001");
});