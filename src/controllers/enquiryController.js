import GuestEnquiry from "../models/GuestEnquiry.js";
import { sendThankYouMessage, sendAdminEnquiryNotification } from "../services/whatsappService.js";

// @desc    Create a new guest enquiry
// @route   POST /api/enquiries
// @access  Public
export const createEnquiry = async (req, res) => {
  try {
    const {
      name,
      phoneNo,
      category,
      checkIn,
      checkOut,
      guests,
      children,
      status,
      remarks,
      followUpDate,
      amountQuoted,
      amountReceived,
      updatedBy
    } = req.body;

    const enquiry = new GuestEnquiry({
      name,
      phoneNo,
      category,
      checkIn,
      checkOut,
      guests,
      children,
      status,
      remarks,
      followUpDate,
      amountQuoted,
      amountReceived,
      updatedBy,
    });

    const savedEnquiry = await enquiry.save();
    
    // Trigger WhatsApp notification asynchronously
    sendThankYouMessage(savedEnquiry);
    sendAdminEnquiryNotification(savedEnquiry);

    res.status(201).json(savedEnquiry);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc    Get all guest enquiries with optional filtering
// @route   GET /api/enquiries
// @access  Public
export const getEnquiries = async (req, res) => {
  try {
    const { status, category, search, limit = 50, page = 1 } = req.query;
    let query = {};

    if (status) {
      query.status = status;
    }

    if (category) {
      query.category = category;
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { phoneNo: { $regex: search, $options: "i" } },
      ];
    }

    const limitNum = parseInt(limit, 10);
    const skipNum = (parseInt(page, 10) - 1) * limitNum;

    const enquiries = await GuestEnquiry.find(query)
      .sort({ createdAt: -1 })
      .skip(skipNum)
      .limit(limitNum);
      
    res.status(200).json(enquiries);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get a single guest enquiry by ID
// @route   GET /api/enquiries/:id
// @access  Public
export const getEnquiryById = async (req, res) => {
  try {
    const enquiry = await GuestEnquiry.findById(req.params.id);
    if (!enquiry) {
      return res.status(404).json({ message: "Guest enquiry not found" });
    }
    res.status(200).json(enquiry);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update a guest enquiry
// @route   PUT /api/enquiries/:id
// @access  Public
export const updateEnquiry = async (req, res) => {
  try {
    const updatedEnquiry = await GuestEnquiry.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!updatedEnquiry) {
      return res.status(404).json({ message: "Guest enquiry not found" });
    }

    res.status(200).json(updatedEnquiry);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// @desc    Delete a guest enquiry
// @route   DELETE /api/enquiries/:id
// @access  Public
export const deleteEnquiry = async (req, res) => {
  try {
    const enquiry = await GuestEnquiry.findByIdAndDelete(req.params.id);
    if (!enquiry) {
      return res.status(404).json({ message: "Guest enquiry not found" });
    }
    res.status(200).json({ message: "Guest enquiry deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get enquiry statistics (Total, New, Confirmed, Revenue)
// @route   GET /api/enquiries/stats
// @access  Private
export const getEnquiryStats = async (req, res) => {
  try {
    const stats = await GuestEnquiry.aggregate([
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          newCount: {
            $sum: {
              $cond: [{ $eq: ["$status", "New Enquiry"] }, 1, 0],
            },
          },
          confirmedCount: {
            $sum: {
              $cond: [{ $eq: ["$status", "Booking Confirmed"] }, 1, 0],
            },
          },
          totalRevenue: { $sum: "$amountReceived" },
        },
      },
    ]);

    const result = stats[0] || {
      total: 0,
      newCount: 0,
      confirmedCount: 0,
      totalRevenue: 0,
    };

    res.status(200).json({
      total: result.total,
      new: result.newCount,
      confirmed: result.confirmedCount,
      revenue: result.totalRevenue,
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};
