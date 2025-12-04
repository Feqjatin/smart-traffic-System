const express = require("express");
const mongoose = require("mongoose");
const router = express.Router();

// --- Existing Connection 1: For Violations (Traffic Violation DB) ---
// Create a separate connection to traffic_violation_db
const trafficViolationDB = mongoose.createConnection("mongodb+srv://bsshah161104_db_user:bhavya1611@cluster0.4elsmuu.mongodb.net/traffic_violation_db");

// Define Violation schema for traffic_violation_db
const violationSchema = new mongoose.Schema({}, { strict: false });
const Violation = trafficViolationDB.model("Violation", violationSchema, "violations");

// Import your existing models (for user database)
const Admin = require("../models/Admin"); // Make sure to import Admin model
// NOTE: User model is assumed to be available or imported if needed by /:vehicle_ID route

// --- NEW Connection 2: For Accidents (Accident Detection DB) ---
const accidentDB = mongoose.createConnection("mongodb+srv://bsshah161104_db_user:bhavya1611@cluster0.4elsmuu.mongodb.net/accident_detection");

accidentDB.on('error', console.error.bind(console, 'Accident DB connection error:'));

// Define the Schema for Accident Records
const accidentSchema = new mongoose.Schema({
    image_path: String,
    time: String,
    location: String,
    confidence: Number,
    frame_number: Number,
    timestamp: Date,
}, { strict: false });

// Define the Mongoose Model for the 'accidents' collection
const Accident = accidentDB.model("Accident", accidentSchema, "accidents");


// Helper function to log activity (Unchanged)
const logActivity = async (activityData) => {
    try {
        console.log('📝 Attempting to log activity:', activityData);
        
        if (!activityData.performedBy || !activityData.performedBy.corporation_id) {
            console.error('❌ Missing corporation_id in performedBy');
            return;
        }

        const response = await fetch('http://localhost:5000/api/admin/recent-activity', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(activityData)
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error('❌ Failed to create recent activity entry:', response.status, errorText);
        } else {
            console.log('✅ Recent activity created successfully');
        }
    } catch (error) {
        console.error('❌ Error creating recent activity:', error);
    }
};

// IMPORTANT: Put more specific routes BEFORE parameterized routes

// --- NEW ACCIDENT REPORTS ROUTE ---
/**
 * @route GET /api/memo/reports
 * @description Fetches all accident reports from the 'accidents' collection.
 */
router.get("/reports", async (req, res) => {
    try {
        console.log("Fetching all accident reports...");

        // Fetch all documents from the Accident model, sorting by newest timestamp first.
        const reports = await Accident.find({}).sort({ timestamp: -1 });

        console.log(`✅ Successfully fetched ${reports.length} accident reports.`);
        
        return res.status(200).json({
            success: true,
            count: reports.length,
            reports: reports
        });
    } catch (error) {
        console.error("❌ Error fetching accident reports:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch accident reports from the database.",
            error: error.message
        });
    }
});


// Debug endpoint to check database connection (Unchanged)
router.get("/debug/check-violations", async (req, res) => {
    try {
        const totalViolations = await Violation.countDocuments();
        const sampleViolations = await Violation.find().limit(5);
        
        res.json({
            totalViolations,
            sampleViolations: sampleViolations.map(v => ({
                _id: v._id,
                plate_text: v.plate_text,
                vehicle_id: v.vehicle_id,
                violation_types: v.violation_types,
                fine_amount: v.fine_amounts?.final_amount
            }))
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Get all memos (for admin dashboard) - MUST BE BEFORE /:vehicle_ID route (Unchanged)
router.get("/", async (req, res) => {
    try {
        const { status, page = 1, limit = 100 } = req.query;
        
        let query = {};
        if (status === 'paid') {
            query["payment_info.is_paid"] = true;
        } else if (status === 'unpaid') {
            query["payment_info.is_paid"] = false;
        }

        console.log(`📋 Fetching all violations with query:`, query);

        const violations = await Violation.find(query)
            .sort({ timestamp: -1 })
            .limit(limit * 1)
            .skip((page - 1) * limit);

        const total = await Violation.countDocuments(query);

        console.log(`📊 Found ${violations.length} violations out of ${total} total`);

        // Transform to memo format for frontend
        const memos = violations.map(violation => ({
            _id: violation._id,
            vehicle_ID: violation.vehicle_id || violation.plate_text,
            plate_text: violation.plate_text,
            rule_Broken: violation.violation_details?.[0]?.description || 
                            violation.violation_types?.map(type => type.replace(/-/g, ' ')).join(", ") || 
                            "Traffic Violation",
            fine_Amount: violation.fine_amounts?.final_amount || 0,
            status: violation.payment_info?.is_paid ? "paid" : "unpaid",
            date: violation.timestamp,
            location: violation.location,
            evidenceImage: violation.cloudinary_url || 
                            (violation.evidence_path ? 
                             `http://localhost:5000/${violation.evidence_path.replace(/\\/g, '/')}` : 
                             null),
            comp_message: violation.comp_message,
            complainedAt: violation.complainedAt,
            complaint_status: violation.complaint_status,
            fullDetails: {
                location: violation.location,
                plate_text: violation.plate_text,
                vehicle_id: violation.vehicle_id,
                violation_types: violation.violation_types,
                violation_details: violation.violation_details,
                confidence_scores: violation.confidence_scores,
                fine_amounts: violation.fine_amounts,
                payment_info: violation.payment_info,
                timestamp: violation.timestamp,
                evidence_path: violation.cloudinary_url || violation.evidence_path,
                status: violation.status
            }
        }));

        res.json({
            memos,
            totalPages: Math.ceil(total / limit),
            currentPage: parseInt(page),
            total
        });
    } catch (error) {
        console.error('❌ Error fetching all memos:', error);
        res.status(500).json({ error: error.message });
    }
});

// Generate memo automatically (if needed) (Unchanged)
router.post("/generate", async (req, res) => {
    try {
        const { vehicle_ID, rule_Broken, fine_Amount } = req.body;

        // Check if user exists with this vehicle_ID
        const user = await User.findOne({ vehicle_ID });
        if (!user) return res.status(404).json({ message: "User not found" });

        // Create memo
        const memo = new Memo({
            vehicle_ID,
            rule_Broken,
            fine_Amount
        });

        await memo.save();
        res.status(201).json({ message: "Memo generated", memo });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Pay memo (update status) - UPDATED: Update violation payment info (Unchanged)
router.put("/pay/:id", async (req, res) => {
    try {
        const { payment_method = "online", paid_amount, performedBy } = req.body;

        console.log(`💳 Processing payment for violation: ${req.params.id}`);

        // Update the violation in traffic_violation_db
        const violation = await Violation.findByIdAndUpdate(
            req.params.id,
            {
                "payment_info.is_paid": true,
                "payment_info.paid_date": new Date(),
                "payment_info.paid_amount": paid_amount,
                "payment_info.payment_method": payment_method,
                "status": "paid"
            },
            { new: true }
        );

        if (!violation) {
            console.log(`❌ Violation not found: ${req.params.id}`);
            return res.status(404).json({ message: "Violation not found" });
        }

        console.log(`✅ Payment processed for violation: ${violation.plate_text}`);

        // Log payment activity if performedBy data is provided
        if (performedBy && performedBy.corporation_id) {
            await logActivity({
                action: 'payment_processed',
                target: 'violation',
                targetId: req.params.id,
                details: {
                    plate_number: violation.plate_text,
                    fine_amount: violation.fine_amounts?.final_amount || 0,
                    paid_amount: paid_amount,
                    payment_method: payment_method,
                    status: 'paid'
                },
                performedBy: performedBy,
                timestamp: new Date().toISOString()
            });
        }

        res.json({ 
            message: "Memo paid successfully", 
            memo: {
                _id: violation._id,
                status: "paid",
                vehicle_ID: violation.plate_text,
                fine_Amount: violation.fine_amounts?.final_amount
            }
        });
    } catch (error) {
        console.error('❌ Error processing payment:', error);
        res.status(500).json({ error: error.message });
    }
});

// DELETE memo endpoint with recent activity logging (Unchanged)
router.delete("/:id", async (req, res) => {
    try {
        const { performedBy } = req.body;

        console.log(`🗑️ Deleting violation: ${req.params.id}`);
        console.log('PerformedBy data:', performedBy);

        // Find the violation first to get details for activity logging
        const violation = await Violation.findById(req.params.id);
        if (!violation) {
            console.log(`❌ Violation not found: ${req.params.id}`);
            return res.status(404).json({ message: "Violation not found" });
        }

        console.log(`📋 Found violation to delete:`, {
            id: violation._id,
            plate_text: violation.plate_text,
            violation_types: violation.violation_types,
            fine_amount: violation.fine_amounts?.final_amount,
            location: violation.location
        });

        // Delete the violation
        await Violation.findByIdAndDelete(req.params.id);
        
        console.log(`✅ Violation deleted successfully: ${req.params.id}`);

        // Log deletion activity if performedBy data is provided
        if (performedBy && performedBy.corporation_id) {
            console.log('📝 Logging deletion activity for performedBy:', performedBy);
            
            const activityData = {
                action: 'delete_memo',
                target: 'violation',
                targetId: req.params.id,
                details: {
                    plate_number: violation.plate_text,
                    violation_types: violation.violation_types || ['Unknown Violation'],
                    fine_amount: violation.fine_amounts?.final_amount || 0,
                    location: violation.location || 'Unknown Location',
                    status: violation.payment_info?.is_paid ? 'paid' : 'unpaid'
                },
                performedBy: performedBy,
                timestamp: new Date().toISOString()
            };

            console.log('Activity data to log:', activityData);

            await logActivity(activityData);
        } else {
            console.log('❌ No performedBy data provided, skipping activity logging');
        }

        res.json({ message: "Memo deleted successfully" });
    } catch (error) {
        console.error('❌ Error deleting memo:', error);
        res.status(500).json({ error: error.message });
    }
});

// Fetch memos for a user - UPDATED: Match user's vehicle_ID with violation's plate_text (Unchanged)
// IMPORTANT: This route with :vehicle_ID parameter must come AFTER all specific routes
router.get("/:vehicle_ID", async (req, res) => {
    try {
        const vehicle_ID = req.params.vehicle_ID;
        console.log(`🔍 Fetching violations for vehicle ID: ${vehicle_ID}`);

        // Find user to get their vehicle information
        const user = await User.findOne({ vehicle_ID });
        if (!user) {
            console.log(`❌ User not found with vehicle_ID: ${vehicle_ID}`);
            return res.status(404).json({ message: "User not found" });
        }

        console.log(`✅ User found: ${user.vehicle_ID}`);

        // Find violations where plate_text matches the user's vehicle_ID
        const violations = await Violation.find({ 
            plate_text: vehicle_ID 
        }).sort({ timestamp: -1 });

        console.log(`📊 Found ${violations.length} violations for plate: ${vehicle_ID}`);

        // Log first violation for debugging
        if (violations.length > 0) {
            console.log('Sample violation:', {
                plate_text: violations[0].plate_text,
                violation_types: violations[0].violation_types,
                fine_amount: violations[0].fine_amounts?.final_amount
            });
        }

        // Transform violations to match the frontend's expected memo format
        const memos = violations.map(violation => ({
            // Core fields for MemoList table
            _id: violation._id,
            vehicle_ID: violation.vehicle_id || violation.plate_text,
            rule_Broken: violation.violation_details?.[0]?.description || 
                            violation.violation_types?.map(type => type.replace(/-/g, ' ')).join(", ") || 
                            "Traffic Violation",
            fine_Amount: violation.fine_amounts?.final_amount || 0,
            status: violation.status === "paid" ? "paid" : 
                    violation.payment_info?.is_paid ? "paid" : "unpaid",
            date: violation.timestamp?.$date || violation.timestamp,
            evidenceImage: violation.cloudinary_url || 
                            (violation.evidence_path ? 
                             `http://localhost:5000/${violation.evidence_path.replace(/\\/g, '/')}` : 
                             null),
            complaint: violation.complaint_id || null,
            remark: violation.comp_message || null,
            comp_date: violation.complainedAt || null,
            
            // Fields specifically for ComplaintPage detailed view
            fullDetails: {
                location: violation.location,
                plate_text: violation.plate_text,
                vehicle_id: violation.vehicle_id,
                violation_types: violation.violation_types,
                violation_details: violation.violation_details,
                confidence_scores: violation.confidence_scores,
                fine_amounts: violation.fine_amounts,
                payment_info: violation.payment_info,
                timestamp: violation.timestamp,
                evidence_path: violation.cloudinary_url || violation.evidence_path,
                status: violation.status
            }
        }));

        res.json(memos);
    } catch (error) {
        console.error('❌ Error fetching memos:', error);
        res.status(500).json({ error: error.message });
    }
});

// Export data endpoint with activity logging (Unchanged)
router.post("/export", async (req, res) => {
    try {
        const { filters, format = 'json', performedBy } = req.body;

        console.log(`📤 Exporting violations data with filters:`, filters);

        let query = {};
        if (filters) {
            if (filters.status === 'paid') {
                query["payment_info.is_paid"] = true;
            } else if (filters.status === 'unpaid') {
                query["payment_info.is_paid"] = false;
            }
            
            if (filters.startDate && filters.endDate) {
                query.timestamp = {
                    $gte: new Date(filters.startDate),
                    $lte: new Date(filters.endDate)
                };
            }
        }

        const violations = await Violation.find(query).sort({ timestamp: -1 });

        // Log export activity if performedBy data is provided
        if (performedBy && performedBy.corporation_id) {
            await logActivity({
                action: 'export_data',
                target: 'violations',
                details: {
                    export_format: format,
                    record_count: violations.length,
                    filters_applied: filters || 'none'
                },
                performedBy: performedBy,
                timestamp: new Date().toISOString()
            });
        }

        if (format === 'csv') {
            // Convert to CSV format
            const headers = ['Plate Number', 'Violation Types', 'Fine Amount', 'Status', 'Location', 'Date'];
            const csvData = violations.map(v => [
                v.plate_text || '',
                (v.violation_types || []).join('; '),
                v.fine_amounts?.final_amount || 0,
                v.payment_info?.is_paid ? 'paid' : 'unpaid',
                v.location || '',
                v.timestamp ? new Date(v.timestamp).toISOString() : ''
            ]);

            const csvContent = [headers, ...csvData].map(row => row.join(',')).join('\n');
            
            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', 'attachment; filename=violations_export.csv');
            return res.send(csvContent);
        } else {
            // Default JSON format
            res.json({
                message: "Data exported successfully",
                count: violations.length,
                data: violations
            });
        }

    } catch (error) {
        console.error('❌ Error exporting data:', error);
        res.status(500).json({ error: error.message });
    }
});

// Debug endpoint to test activity logging (Unchanged)
router.post("/test-activity/:corporation_id", async (req, res) => {
    try {
        const { corporation_id } = req.params;
        const { action = 'test_action' } = req.body;

        console.log(`🧪 Testing activity for corporation: ${corporation_id}`);

        const testActivity = {
            action: action,
            target: 'test_target',
            details: { test: true, message: 'This is a test activity from memo routes' },
            performedBy: {
                corporation_id: corporation_id,
                employee_id: 'test_user',
                employee_name: 'Test User',
                designation: 'Tester'
            },
            timestamp: new Date().toISOString()
        };

        await logActivity(testActivity);

        res.json({
            message: "Test activity sent successfully",
            activity: testActivity
        });

    } catch (error) {
        console.error('❌ Error testing activity:', error);
        res.status(500).json({ error: error.message });
    }
});



// Export the router
module.exports = router;