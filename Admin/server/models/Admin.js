const mongoose = require('mongoose');

const employeeSchema = new mongoose.Schema({
  employee_id: {
    type: String,
    required: true,
    unique: true
  },
  name: {
    type: String,
    required: true
  },
  email: {
    type: String,
    required: true,
    unique: true
  },
  phone_number: {
    type: String,
    required: true
  },
  password: {
    type: String,
    required: true
  },
  address: {
    street: String,
    city: String,
    state: String,
    pincode: String
  },
  designation: {
    type: String,
    required: true
  },
  department: {
    type: String,
    required: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  role: {
    type: String,
    enum: ['admin', 'super_admin'],
    default: 'admin'
  },
  permissions: [{
    type: String,
    enum: ['view_violations', 'manage_users', 'manage_complaints', 'generate_reports', 'system_settings']
  }],
  lastLogin: Date,
  createdAt: {
    type: Date,
    default: Date.now
  }
});

const activitySchema = new mongoose.Schema({
  activity_id: {
    type: String,
    required: true,
    unique: true
  },
  action: {
    type: String,
    required: true,
    enum: [
      'login', 
      'logout', 
      'delete_memo', 
      'create_user', 
      'update_settings', 
      'export_data',
      'view_dashboard',
      'access_memo_management',
      'access_analytics',
      'access_vehicle_tracking',
      'access_accident_reports',
      'access_traffic_signal',
      'access_system_settings',
      'payment_processed',
      'complaint_handled',
      'report_generated',
      'data_exported',
      'user_created',
      'user_updated',
      'user_deactivated',
      'system_backup',
      'system_restore'
    ]
  },
  target: {
    type: String,
    required: true
  },
  targetId: String,
  details: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  },
  performedBy: {
    employee_id: {
      type: String,
      required: true
    },
    employee_name: {
      type: String,
      required: true
    },
    designation: {
      type: String,
      required: true
    },
    corporation_id: {
      type: String,
      required: true
    },
    corporation_name: String
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true // Add index for faster sorting
  },
  ipAddress: String,
  userAgent: String,
  sessionId: String
}, {
  timestamps: false // We're using our own timestamp field
});

const adminSchema = new mongoose.Schema({
  corporation_id: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  corporation_name: {
    type: String,
    required: true
  },
  corporation_location: {
    address: {
      type: String,
      required: true
    },
    city: {
      type: String,
      required: true
    },
    state: {
      type: String,
      required: true
    },
    pincode: {
      type: String,
      required: true
    },
    coordinates: {
      latitude: Number,
      longitude: Number
    }
  },
  contact_info: {
    phone: String,
    email: String,
    website: String
  },
  employees: [employeeSchema],
  recent_activities: {
    type: [activitySchema],
    default: [] // Initialize as empty array
  },
  isActive: {
    type: Boolean,
    default: true
  },
  settings: {
    max_employees: {
      type: Number,
      default: 50
    },
    activity_retention_days: {
      type: Number,
      default: 90
    },
    auto_logout_minutes: {
      type: Number,
      default: 30
    },
    allow_multiple_sessions: {
      type: Boolean,
      default: false
    }
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: false // We're handling timestamps manually
});

// Update the updatedAt field before saving
adminSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  
  // Ensure recent_activities is always an array
  if (!this.recent_activities) {
    this.recent_activities = [];
  }
  
  next();
});

// Index for faster activity queries
adminSchema.index({ 
  'recent_activities.timestamp': -1,
  corporation_id: 1 
});

// Index for employee queries
adminSchema.index({ 
  'employees.employee_id': 1,
  'employees.email': 1 
});

// Static method to add activity
adminSchema.statics.addActivity = async function(corporationId, activityData) {
  try {
    const corporation = await this.findOne({ corporation_id: corporationId });
    if (!corporation) {
      throw new Error('Corporation not found');
    }

    const newActivity = {
      activity_id: `ACT${Date.now()}${Math.floor(1000 + Math.random() * 9000)}`,
      ...activityData,
      timestamp: new Date()
    };

    // Add to recent activities array
    corporation.recent_activities.unshift(newActivity);
    
    // Keep only the 100 most recent activities
    if (corporation.recent_activities.length > 100) {
      corporation.recent_activities = corporation.recent_activities.slice(0, 100);
    }

    await corporation.save();
    return newActivity;
  } catch (error) {
    console.error('Error adding activity:', error);
    throw error;
  }
};

// Static method to get recent activities
adminSchema.statics.getRecentActivities = async function(corporationId, limit = 50) {
  try {
    const corporation = await this.findOne({ corporation_id: corporationId });
    if (!corporation) {
      throw new Error('Corporation not found');
    }

    const activities = corporation.recent_activities || [];
    
    // Sort by timestamp descending and limit
    return activities
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, limit);
  } catch (error) {
    console.error('Error getting activities:', error);
    throw error;
  }
};

// Instance method to add employee
adminSchema.methods.addEmployee = function(employeeData) {
  const employee_id = `EMP${this.corporation_id}${Math.floor(1000 + Math.random() * 9000)}`;
  
  const newEmployee = {
    employee_id,
    ...employeeData,
    createdAt: new Date()
  };

  this.employees.push(newEmployee);
  return newEmployee;
};

// Instance method to find employee by ID
adminSchema.methods.findEmployeeById = function(employeeId) {
  return this.employees.find(emp => emp.employee_id === employeeId);
};

// Instance method to find employee by email
adminSchema.methods.findEmployeeByEmail = function(email) {
  return this.employees.find(emp => emp.email === email);
};

// Virtual for activity count
adminSchema.virtual('activityCount').get(function() {
  return this.recent_activities ? this.recent_activities.length : 0;
});

// Virtual for employee count
adminSchema.virtual('employeeCount').get(function() {
  return this.employees ? this.employees.length : 0;
});

// Virtual for active employee count
adminSchema.virtual('activeEmployeeCount').get(function() {
  return this.employees ? this.employees.filter(emp => emp.isActive).length : 0;
});

// Transform to JSON options
adminSchema.set('toJSON', {
  virtuals: true,
  transform: function(doc, ret) {
    // Remove password from employees in JSON output
    if (ret.employees) {
      ret.employees = ret.employees.map(emp => {
        const { password, ...employeeWithoutPassword } = emp;
        return employeeWithoutPassword;
      });
    }
    return ret;
  }
});

module.exports = mongoose.model('Admin', adminSchema);