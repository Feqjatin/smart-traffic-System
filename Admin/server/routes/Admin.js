const express = require('express');
const Admin = require('../models/Admin');
const router = express.Router();
const nodemailer = require("nodemailer");

// Email transporter
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// Helper function to log activity
const logActivity = async (corporationId, activityData) => {
  try {
    const corporation = await Admin.findOne({ corporation_id: corporationId });
    if (!corporation) {
      console.error('Corporation not found for activity logging');
      return;
    }

    const newActivity = {
      activity_id: `ACT${Date.now()}${Math.floor(1000 + Math.random() * 9000)}`,
      ...activityData,
      timestamp: new Date()
    };

    // Initialize activities array if it doesn't exist
    if (!corporation.recent_activities) {
      corporation.recent_activities = [];
    }

    corporation.recent_activities.unshift(newActivity);
    
    // Keep only the 100 most recent activities
    if (corporation.recent_activities.length > 100) {
      corporation.recent_activities = corporation.recent_activities.slice(0, 100);
    }

    await corporation.save();
    console.log('✅ Activity logged successfully:', activityData.action);
    return newActivity;
  } catch (error) {
    console.error('❌ Error logging activity:', error);
    throw error;
  }
};

// Unified Signup Endpoint
router.post("/signup", async (req, res) => {
  try {
    const {
      corporation_id,
      corporation_name,
      corporation_location,
      contact_info,
      employee_details
    } = req.body;

    // Check if corporation exists
    const existingCorporation = await Admin.findOne({ corporation_id });
    
    if (existingCorporation) {
      // Add employee to existing corporation
      
      // Validate employee data
      if (!employee_details || !employee_details.name || !employee_details.email || 
          !employee_details.phone_number || !employee_details.password || 
          !employee_details.designation || !employee_details.department) {
        return res.status(400).json({ error: "All employee details are required" });
      }

      // Check if employee email already exists
      const existingEmployee = existingCorporation.employees.find(
        emp => emp.email === employee_details.email
      );
      
      if (existingEmployee) {
        return res.status(400).json({ error: "Employee email already exists in this corporation" });
      }

      // Generate employee ID
      const employee_id = `EMP${corporation_id}${Math.floor(1000 + Math.random() * 9000)}`;

      const newEmployee = {
        employee_id,
        name: employee_details.name,
        email: employee_details.email,
        phone_number: employee_details.phone_number,
        password: employee_details.password,
        address: employee_details.address || {},
        designation: employee_details.designation,
        department: employee_details.department,
        role: 'admin',
        permissions: ['view_violations']
      };

      existingCorporation.employees.push(newEmployee);
      await existingCorporation.save();

      // Log activity
      try {
        await logActivity(corporation_id, {
          action: 'create_user',
          target: 'employee',
          targetId: employee_id,
          details: {
            employee_name: employee_details.name,
            email: employee_details.email,
            designation: employee_details.designation,
            department: employee_details.department
          },
          performedBy: {
            employee_id: 'system',
            employee_name: 'System',
            designation: 'System'
          },
          ipAddress: req.ip
        });
      } catch (activityError) {
        console.error('Failed to log activity:', activityError);
        // Continue even if activity logging fails
      }

      // Send welcome email
      try {
        await transporter.sendMail({
          from: process.env.EMAIL_USER,
          to: employee_details.email,
          subject: "Welcome to Urban Eye Admin Portal",
          html: `
            <h2>Welcome to Urban Eye Admin Portal</h2>
            <p>Dear ${employee_details.name},</p>
            <p>You have been added as an admin to <strong>${existingCorporation.corporation_name}</strong>.</p>
            <p><strong>Your Login Details:</strong></p>
            <ul>
              <li>Corporation ID: ${corporation_id}</li>
              <li>Employee ID: ${employee_id}</li>
              <li>Email: ${employee_details.email}</li>
              <li>Password: ${employee_details.password}</li>
              <li>Designation: ${employee_details.designation}</li>
              <li>Department: ${employee_details.department}</li>
            </ul>
            <p><strong>Login URL:</strong> ${process.env.APP_URL || 'http://localhost:3000/admin/login'}</p>
            <p>You can now login to the admin portal using your credentials.</p>
            <br>
            <p><strong>Important Security Notice:</strong></p>
            <ul>
              <li>Keep your login credentials secure</li>
              <li>Do not share your password with anyone</li>
              <li>Change your password after first login</li>
            </ul>
            <br>
            <p>Best regards,<br>Urban Eye Team</p>
          `
        });
        console.log('✅ Welcome email sent successfully');
      } catch (emailError) {
        console.error("❌ Failed to send welcome email:", emailError);
        return res.status(500).json({ error: "Registration successful but failed to send email" });
      }

      return res.status(200).json({
        message: "Employee added successfully! Login credentials sent via email.",
        corporation: {
          corporation_id: existingCorporation.corporation_id,
          corporation_name: existingCorporation.corporation_name
        },
        employee: {
          employee_id,
          name: employee_details.name,
          email: employee_details.email,
          designation: employee_details.designation,
          department: employee_details.department
        }
      });

    } else {
      // Register new corporation
      
      // Validate required fields for new corporation
      if (!corporation_name || !corporation_location || !employee_details) {
        return res.status(400).json({ error: "All required fields must be provided for new corporation" });
      }

      if (!corporation_location.address || !corporation_location.city || 
          !corporation_location.state || !corporation_location.pincode) {
        return res.status(400).json({ error: "All corporation location fields are required" });
      }

      if (!employee_details.name || !employee_details.email || !employee_details.phone_number || 
          !employee_details.password || !employee_details.designation || !employee_details.department) {
        return res.status(400).json({ error: "All employee details are required" });
      }

      // Generate employee ID
      const employee_id = `EMP${corporation_id}${Math.floor(1000 + Math.random() * 9000)}`;

      // Create new corporation
      const newCorporation = new Admin({
        corporation_id,
        corporation_name,
        corporation_location: {
          address: corporation_location.address,
          city: corporation_location.city,
          state: corporation_location.state,
          pincode: corporation_location.pincode,
          coordinates: corporation_location.coordinates || {}
        },
        contact_info: contact_info || {},
        employees: [{
          employee_id,
          name: employee_details.name,
          email: employee_details.email,
          phone_number: employee_details.phone_number,
          password: employee_details.password,
          address: employee_details.address || {},
          designation: employee_details.designation,
          department: employee_details.department,
          role: 'super_admin',
          permissions: ['view_violations', 'manage_users', 'manage_complaints', 'generate_reports', 'system_settings']
        }],
        recent_activities: [] // Initialize empty activities array
      });

      await newCorporation.save();

      // Log activity
      try {
        await logActivity(corporation_id, {
          action: 'create_user',
          target: 'corporation',
          targetId: corporation_id,
          details: {
            corporation_name: corporation_name,
            super_admin: employee_details.name,
            email: employee_details.email
          },
          performedBy: {
            employee_id: 'system',
            employee_name: 'System',
            designation: 'System'
          },
          ipAddress: req.ip
        });
      } catch (activityError) {
        console.error('Failed to log activity:', activityError);
        // Continue even if activity logging fails
      }

      // Send welcome email
      try {
        await transporter.sendMail({
          from: process.env.EMAIL_USER,
          to: employee_details.email,
          subject: "Welcome to Urban Eye Admin Portal - Corporation Registered",
          html: `
            <h2>Welcome to Urban Eye Admin Portal</h2>
            <p>Dear ${employee_details.name},</p>
            <p>Your corporation <strong>${corporation_name}</strong> has been successfully registered with Urban Eye.</p>
            
            <p><strong>Corporation Details:</strong></p>
            <ul>
              <li>Corporation Name: ${corporation_name}</li>
              <li>Corporation ID: ${corporation_id}</li>
              <li>Address: ${corporation_location.address}, ${corporation_location.city}, ${corporation_location.state} - ${corporation_location.pincode}</li>
            </ul>
            
            <p><strong>Your Login Details:</strong></p>
            <ul>
              <li>Corporation ID: ${corporation_id}</li>
              <li>Employee ID: ${employee_id}</li>
              <li>Email: ${employee_details.email}</li>
              <li>Password: ${employee_details.password}</li>
              <li>Designation: ${employee_details.designation}</li>
              <li>Department: ${employee_details.department}</li>
              <li>Role: Super Admin (Full Access)</li>
            </ul>
            
            <p><strong>Login URL:</strong> ${process.env.APP_URL || 'http://localhost:3000/admin/login'}</p>
            <p>You can now login to the admin portal using your credentials.</p>
            
            <br>
            <p><strong>Super Admin Privileges:</strong></p>
            <ul>
              <li>Manage all employees in your corporation</li>
              <li>View all violation reports</li>
              <li>Generate analytics and reports</li>
              <li>Manage system settings</li>
              <li>Add new admin employees</li>
            </ul>
            
            <br>
            <p><strong>Security Notice:</strong></p>
            <ul>
              <li>Keep your login credentials secure</li>
              <li>You are responsible for all admin activities</li>
              <li>Change your password after first login</li>
              <li>Add additional employees as needed</li>
            </ul>
            
            <br>
            <p>Best regards,<br>Urban Eye Team</p>
          `
        });
        console.log('✅ Welcome email sent successfully');
      } catch (emailError) {
        console.error("❌ Failed to send welcome email:", emailError);
        return res.status(500).json({ error: "Registration successful but failed to send email" });
      }

      return res.status(201).json({
        message: "Corporation registered successfully! Login credentials sent via email.",
        corporation: {
          corporation_id: newCorporation.corporation_id,
          corporation_name: newCorporation.corporation_name,
          corporation_location: newCorporation.corporation_location
        },
        employee: {
          employee_id,
          name: employee_details.name,
          email: employee_details.email,
          designation: employee_details.designation,
          department: employee_details.department,
          role: 'super_admin'
        }
      });
    }

  } catch (err) {
    console.error("❌ Error in signup:", err);
    
    // Handle Mongoose validation errors
    if (err.name === 'ValidationError') {
      const errors = Object.values(err.errors).map(error => error.message);
      return res.status(400).json({ error: errors.join(', ') });
    }
    
    res.status(500).json({ error: "Server error during registration" });
  }
});

// Check Corporation Only (without employee details)
router.post("/check-corporation", async (req, res) => {
  try {
    const { corporation_id } = req.body;

    if (!corporation_id) {
      return res.status(400).json({ error: "Corporation ID is required" });
    }

    // Check if corporation exists
    const existingCorporation = await Admin.findOne({ corporation_id });
    
    if (existingCorporation) {
      return res.status(200).json({
        message: "Corporation found",
        corporationExists: true,
        corporation: {
          corporation_id: existingCorporation.corporation_id,
          corporation_name: existingCorporation.corporation_name,
          corporation_location: existingCorporation.corporation_location
        }
      });
    } else {
      return res.status(404).json({
        error: "Corporation not found",
        corporationExists: false
      });
    }

  } catch (err) {
    console.error("❌ Error in check-corporation:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// Admin Login
router.post("/login", async (req, res) => {
  try {
    const { corporation_id, employee_id, password } = req.body;

    console.log(`🔐 Login attempt for corporation: ${corporation_id}, employee: ${employee_id}`);

    // Find corporation
    const corporation = await Admin.findOne({ 
      corporation_id,
      isActive: true 
    });

    if (!corporation) {
      console.log(`❌ Corporation not found: ${corporation_id}`);
      return res.status(404).json({ error: "Corporation not found or inactive" });
    }

    // Find employee within corporation
    const employee = corporation.employees.find(emp => 
      emp.employee_id === employee_id && 
      emp.isActive === true
    );

    if (!employee) {
      console.log(`❌ Employee not found: ${employee_id}`);
      return res.status(404).json({ error: "Employee not found or inactive" });
    }

    if (employee.password !== password) {
      console.log(`❌ Invalid password for employee: ${employee_id}`);
      return res.status(400).json({ error: "Invalid password" });
    }

    // Update last login
    employee.lastLogin = new Date();
    await corporation.save();

    // Log login activity
    try {
      await logActivity(corporation_id, {
        action: 'login',
        target: 'system',
        details: {
          employee_name: employee.name,
          designation: employee.designation
        },
        performedBy: {
          employee_id: employee.employee_id,
          employee_name: employee.name,
          designation: employee.designation
        },
        ipAddress: req.ip
      });
    } catch (activityError) {
      console.error('Failed to log login activity:', activityError);
      // Continue even if activity logging fails
    }

    console.log(`✅ Login successful for: ${employee.name} (${employee_id})`);

    res.json({
      message: "Login successful!",
      admin: {
        corporation_id: corporation.corporation_id,
        corporation_name: corporation.corporation_name,
        corporation_location: corporation.corporation_location,
        employee: {
          employee_id: employee.employee_id,
          name: employee.name,
          email: employee.email,
          designation: employee.designation,
          department: employee.department,
          role: employee.role,
          permissions: employee.permissions
        }
      }
    });

  } catch (err) {
    console.error("❌ Login error:", err);
    res.status(500).json({ error: "Server error during login" });
  }
});

// Add new employee to corporation (protected route)
router.post("/:corporation_id/employees", async (req, res) => {
  try {
    const { corporation_id } = req.params;
    const employeeData = req.body;

    console.log(`👥 Adding employee to corporation: ${corporation_id}`);

    const corporation = await Admin.findOne({ corporation_id });
    if (!corporation) {
      return res.status(404).json({ error: "Corporation not found" });
    }

    // Check if employee email already exists
    const existingEmployee = corporation.employees.find(
      emp => emp.email === employeeData.email
    );
    if (existingEmployee) {
      return res.status(400).json({ error: "Employee email already exists in this corporation" });
    }

    // Generate employee ID
    const employee_id = `EMP${corporation_id}${Math.floor(1000 + Math.random() * 9000)}`;

    const newEmployee = {
      employee_id,
      name: employeeData.name,
      email: employeeData.email,
      phone_number: employeeData.phone_number,
      password: employeeData.password,
      address: employeeData.address,
      designation: employeeData.designation,
      department: employeeData.department,
      role: employeeData.role || 'admin',
      permissions: employeeData.permissions || ['view_violations']
    };

    corporation.employees.push(newEmployee);
    await corporation.save();

    // Log activity
    try {
      await logActivity(corporation_id, {
        action: 'create_user',
        target: 'employee',
        targetId: employee_id,
        details: {
          employee_name: employeeData.name,
          email: employeeData.email,
          designation: employeeData.designation,
          department: employeeData.department
        },
        performedBy: {
          employee_id: req.body.performedBy?.employee_id || 'system',
          employee_name: req.body.performedBy?.employee_name || 'System',
          designation: req.body.performedBy?.designation || 'System'
        },
        ipAddress: req.ip
      });
    } catch (activityError) {
      console.error('Failed to log activity:', activityError);
      // Continue even if activity logging fails
    }

    // Send welcome email to new employee
    try {
      await transporter.sendMail({
        from: process.env.EMAIL_USER,
        to: employeeData.email,
        subject: "Welcome to Urban Eye Admin Portal",
        html: `
          <h2>Welcome to Urban Eye Admin Portal</h2>
          <p>Dear ${employeeData.name},</p>
          <p>You have been added as an admin to <strong>${corporation.corporation_name}</strong>.</p>
          <p><strong>Your Login Details:</strong></p>
          <ul>
            <li>Corporation ID: ${corporation_id}</li>
            <li>Employee ID: ${employee_id}</li>
            <li>Email: ${employeeData.email}</li>
            <li>Password: ${employeeData.password}</li>
            <li>Designation: ${employeeData.designation}</li>
            <li>Department: ${employeeData.department}</li>
            <li>Role: ${employeeData.role || 'admin'}</li>
          </ul>
          <p><strong>Login URL:</strong> ${process.env.APP_URL || 'http://localhost:3000/admin/login'}</p>
          <p>You can now login to the admin portal using your credentials.</p>
          <br>
          <p>Best regards,<br>Urban Eye Team</p>
        `
      });
      console.log('✅ Welcome email sent to:', employeeData.email);
    } catch (emailError) {
      console.error("Failed to send welcome email:", emailError);
    }

    res.status(201).json({
      message: "Employee added successfully",
      employee: {
        employee_id,
        name: employeeData.name,
        email: employeeData.email,
        designation: employeeData.designation,
        department: employeeData.department
      }
    });

  } catch (err) {
    console.error("❌ Error adding employee:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// Get corporation details (protected route)
router.get("/:corporation_id", async (req, res) => {
  try {
    const { corporation_id } = req.params;

    console.log(`📋 Fetching corporation details: ${corporation_id}`);

    const corporation = await Admin.findOne({ corporation_id });
    if (!corporation) {
      return res.status(404).json({ error: "Corporation not found" });
    }

    // Exclude passwords from response
    const corporationData = {
      ...corporation.toObject(),
      employees: corporation.employees.map(emp => ({
        employee_id: emp.employee_id,
        name: emp.name,
        email: emp.email,
        phone_number: emp.phone_number,
        address: emp.address,
        designation: emp.designation,
        department: emp.department,
        role: emp.role,
        permissions: emp.permissions,
        isActive: emp.isActive,
        lastLogin: emp.lastLogin,
        createdAt: emp.createdAt
      }))
    };

    res.json({ corporation: corporationData });

  } catch (err) {
    console.error("❌ Error fetching corporation:", err);
    res.status(500).json({ error: "Server error" });
  }
});

// Recent Activities Endpoint
router.post("/recent-activity", async (req, res) => {
  try {
    const {
      action,
      target,
      targetId,
      details,
      timestamp,
      performedBy
    } = req.body;

    console.log('📝 Logging activity:', { action, target, performedBy });

    if (!performedBy || !performedBy.corporation_id) {
      return res.status(400).json({ error: "Corporation ID is required" });
    }

    // Find the corporation
    const corporation = await Admin.findOne({ corporation_id: performedBy.corporation_id });
    if (!corporation) {
      console.log(`❌ Corporation not found: ${performedBy.corporation_id}`);
      return res.status(404).json({ error: "Corporation not found" });
    }

    // Create activity object WITH corporation_id in performedBy
    const newActivity = {
      activity_id: `ACT${Date.now()}${Math.floor(1000 + Math.random() * 9000)}`,
      action,
      target,
      targetId,
      details: details || {},
      performedBy: {
        employee_id: performedBy.employee_id,
        employee_name: performedBy.employee_name,
        designation: performedBy.designation,
        corporation_id: performedBy.corporation_id, // ADD THIS - REQUIRED BY SCHEMA
        corporation_name: performedBy.corporation_name || 'Unknown Corporation'
      },
      timestamp: timestamp || new Date(),
      ipAddress: req.ip || req.connection.remoteAddress
    };

    console.log('✅ Created activity object with corporation_id:', newActivity.performedBy.corporation_id);

    // Initialize activities array if it doesn't exist
    if (!corporation.recent_activities) {
      corporation.recent_activities = [];
    }

    // Add to recent activities array
    corporation.recent_activities.unshift(newActivity);
    
    // Keep only the 100 most recent activities
    if (corporation.recent_activities.length > 100) {
      corporation.recent_activities = corporation.recent_activities.slice(0, 100);
    }

    // Save the corporation document
    await corporation.save();
    console.log(`✅ Activity saved for corporation: ${performedBy.corporation_id}, total activities: ${corporation.recent_activities.length}`);

    res.status(201).json({
      message: "Activity logged successfully",
      activity: newActivity
    });

  } catch (err) {
    console.error("❌ Error logging recent activity:", err);
    
    // More detailed error logging
    if (err.name === 'ValidationError') {
      console.error('Validation errors:', JSON.stringify(err.errors, null, 2));
    }
    
    res.status(500).json({ error: "Server error while logging activity" });
  }
});

// Get recent activities for a corporation
router.get("/:corporation_id/recent-activities", async (req, res) => {
  try {
    const { corporation_id } = req.params;
    const { limit = 50 } = req.query;

    console.log(`📋 Fetching recent activities for corporation: ${corporation_id}`);

    const corporation = await Admin.findOne({ corporation_id });
    if (!corporation) {
      console.log(`❌ Corporation not found: ${corporation_id}`);
      return res.status(404).json({ error: "Corporation not found" });
    }

    // Get activities from corporation level
    const activities = corporation.recent_activities || [];
    console.log(`📊 Found ${activities.length} activities for corporation: ${corporation_id}`);

    // Sort by timestamp descending and limit
    const sortedActivities = activities
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, parseInt(limit));

    res.json({
      activities: sortedActivities,
      total: activities.length
    });

  } catch (err) {
    console.error("❌ Error fetching recent activities:", err);
    res.status(500).json({ error: "Server error while fetching activities" });
  }
});

// Debug endpoint to check activities for a corporation
router.get("/:corporation_id/debug-activities", async (req, res) => {
  try {
    const { corporation_id } = req.params;

    console.log(`🐛 Debugging activities for corporation: ${corporation_id}`);

    const corporation = await Admin.findOne({ corporation_id });
    if (!corporation) {
      return res.status(404).json({ error: "Corporation not found" });
    }

    res.json({
      corporation_id: corporation.corporation_id,
      corporation_name: corporation.corporation_name,
      has_recent_activities: !!corporation.recent_activities,
      recent_activities_count: corporation.recent_activities ? corporation.recent_activities.length : 0,
      recent_activities: corporation.recent_activities || [],
      schema_fields: Object.keys(corporation.toObject())
    });

  } catch (err) {
    console.error("❌ Error debugging activities:", err);
    res.status(500).json({ error: "Server error while debugging activities" });
  }
});

// Test activity endpoint
router.post("/:corporation_id/test-activity", async (req, res) => {
  try {
    const { corporation_id } = req.params;
    const { action = 'test_action', target = 'test_target' } = req.body;

    console.log(`🧪 Testing activity for corporation: ${corporation_id}`);

    const corporation = await Admin.findOne({ corporation_id });
    if (!corporation) {
      return res.status(404).json({ error: "Corporation not found" });
    }

    // Create test activity
    const testActivity = {
      activity_id: `TEST${Date.now()}`,
      action,
      target,
      details: { test: true, message: 'This is a test activity' },
      performedBy: {
        employee_id: 'test_user',
        employee_name: 'Test User',
        designation: 'Tester'
      },
      timestamp: new Date(),
      ipAddress: req.ip
    };

    // Initialize activities array if it doesn't exist
    if (!corporation.recent_activities) {
      corporation.recent_activities = [];
    }

    corporation.recent_activities.unshift(testActivity);
    await corporation.save();

    console.log(`✅ Test activity saved for corporation: ${corporation_id}`);

    res.json({
      message: "Test activity created successfully",
      activity: testActivity,
      total_activities: corporation.recent_activities.length
    });

  } catch (err) {
    console.error("❌ Error creating test activity:", err);
    res.status(500).json({ error: "Server error while creating test activity" });
  }
});

module.exports = router;