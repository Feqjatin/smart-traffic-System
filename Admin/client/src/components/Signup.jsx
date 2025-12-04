import React, { useState } from "react";
import SHA256 from "crypto-js/sha256";
import { useNavigate } from "react-router-dom";

export default function AdminSignup() {
  const [formData, setFormData] = useState({
    corporation_id: "",
    corporation_name: "",
    corporation_location: {
      address: "",
      city: "",
      state: "",
      pincode: ""
    },
    contact_info: {
      phone: "",
      email: "",
      website: ""
    },
    employee_details: {
      name: "",
      email: "",
      phone_number: "",
      password: "",
      confirm_password: "",
      address: {
        street: "",
        city: "",
        state: "",
        pincode: ""
      },
      designation: "",
      department: ""
    }
  });

  const [currentStep, setCurrentStep] = useState(1);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);
  const [corporationExists, setCorporationExists] = useState(null);
  const [checkingCorporation, setCheckingCorporation] = useState(false);
  const navigate = useNavigate();

  const handleInputChange = (e, section, subsection = null) => {
    const { name, value } = e.target;
    
    if (subsection) {
      setFormData(prev => ({
        ...prev,
        [section]: {
          ...prev[section],
          [subsection]: {
            ...prev[section][subsection],
            [name]: value
          }
        }
      }));
    } else if (section) {
      setFormData(prev => ({
        ...prev,
        [section]: {
          ...prev[section],
          [name]: value
        }
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }
  };

  const checkCorporation = async () => {
    if (!formData.corporation_id) {
      setError("Please enter Corporation ID");
      return;
    }

    setCheckingCorporation(true);
    setError("");

    try {
      const res = await fetch("http://localhost:5000/api/admin/check-corporation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          corporation_id: formData.corporation_id
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setCorporationExists(data.corporationExists);
        if (data.corporationExists) {
          setSuccess("Corporation found! Please continue with employee details.");
        } else {
          setError("Corporation not found. Please provide corporation details to register new corporation.");
        }
        setCurrentStep(2);
      } else {
        setError(data.error || "Error checking corporation");
      }
    } catch (err) {
      console.error("Corporation check error:", err);
      setError("Server error, please try again later");
    } finally {
      setCheckingCorporation(false);
    }
  };

  const validateStep1 = () => {
    const { corporation_id, corporation_name, corporation_location } = formData;
    
    if (!corporation_id) {
      setError("Please enter Corporation ID");
      return false;
    }
    
    if (corporationExists === false) {
      if (!corporation_name || !corporation_location.address || 
          !corporation_location.city || !corporation_location.state || !corporation_location.pincode) {
        setError("Please fill all corporation details");
        return false;
      }
    }
    
    if (corporation_id.length < 3) {
      setError("Corporation ID must be at least 3 characters");
      return false;
    }
    
    setError("");
    return true;
  };

  const validateStep2 = () => {
    const { employee_details } = formData;
    
    if (!employee_details.name || !employee_details.email || !employee_details.phone_number || 
        !employee_details.designation || !employee_details.department) {
      setError("Please fill all employee details");
      return false;
    }
    
    if (!employee_details.email.includes('@')) {
      setError("Please enter a valid email address");
      return false;
    }
    
    if (employee_details.phone_number.length < 10) {
      setError("Please enter a valid phone number");
      return false;
    }
    
    setError("");
    return true;
  };

  const validateStep3 = () => {
    const { employee_details } = formData;
    
    if (!employee_details.password || !employee_details.confirm_password) {
      setError("Please fill both password fields");
      return false;
    }
    
    if (employee_details.password.length < 6) {
      setError("Password must be at least 6 characters");
      return false;
    }
    
    if (employee_details.password !== employee_details.confirm_password) {
      setError("Passwords do not match");
      return false;
    }
    
    setError("");
    return true;
  };

  const nextStep = () => {
    if (currentStep === 1) {
      if (corporationExists === null) {
        checkCorporation();
      } else if (validateStep1()) {
        setCurrentStep(2);
      }
    } else if (currentStep === 2 && validateStep2()) {
      setCurrentStep(3);
    }
  };

  const prevStep = () => {
    if (currentStep === 1) {
      setCorporationExists(null);
    }
    setCurrentStep(prev => prev - 1);
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (!validateStep3()) return;

    setLoading(true);
    setError("");

    try {
      const hashedPassword = SHA256(formData.employee_details.password).toString();

      const submissionData = {
        corporation_id: formData.corporation_id,
        employee_details: {
          name: formData.employee_details.name,
          email: formData.employee_details.email,
          phone_number: formData.employee_details.phone_number,
          password: hashedPassword,
          designation: formData.employee_details.designation,
          department: formData.employee_details.department,
          address: formData.employee_details.address
        }
      };

      if (corporationExists === false) {
        submissionData.corporation_name = formData.corporation_name;
        submissionData.corporation_location = formData.corporation_location;
        submissionData.contact_info = formData.contact_info;
      }

      const res = await fetch("http://localhost:5000/api/admin/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(submissionData),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Registration failed");
      } else {
        const successMessage = data.message || "Registration successful! Redirecting to login...";
        setSuccess(successMessage);
        setTimeout(() => navigate("/login"), 2000);
      }
    } catch (err) {
      console.error("Registration error:", err);
      setError("Server error, please try again later");
    } finally {
      setLoading(false);
    }
  };

  const StepIndicator = () => (
    <div className="flex items-center justify-center mb-8">
      {[1, 2, 3].map((step) => (
        <React.Fragment key={step}>
          <div className={`flex items-center justify-center w-10 h-10 rounded-full border-2 transition-all duration-500 ${
            step === currentStep 
              ? 'bg-gradient-to-r from-purple-500 to-pink-500 border-transparent text-white scale-110' 
              : step < currentStep 
                ? 'bg-green-500 border-green-500 text-white' 
                : 'border-gray-300 text-gray-400'
          }`}>
            {step < currentStep ? (
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              step
            )}
          </div>
          {step < 3 && (
            <div className={`w-16 h-1 transition-all duration-500 ${
              step < currentStep ? 'bg-green-500' : 'bg-gray-300'
            }`}></div>
          )}
        </React.Fragment>
      ))}
    </div>
  );

  const StepLabels = () => (
    <div className="flex justify-between mb-2 px-4">
      <span className={`text-xs font-medium transition-all duration-300 ${
        currentStep >= 1 ? 'text-purple-600' : 'text-gray-400'
      }`}>
        {corporationExists === false ? 'New Corporation' : 'Corporation'}
      </span>
      <span className={`text-xs font-medium transition-all duration-300 ${
        currentStep >= 2 ? 'text-purple-600' : 'text-gray-400'
      }`}>Employee</span>
      <span className={`text-xs font-medium transition-all duration-300 ${
        currentStep >= 3 ? 'text-purple-600' : 'text-gray-400'
      }`}>Security</span>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-pink-50 to-indigo-100 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -right-32 w-96 h-96 bg-purple-200 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-float"></div>
        <div className="absolute -bottom-40 -left-32 w-96 h-96 bg-pink-200 rounded-full mix-blend-multiply filter blur-3xl opacity-70 animate-float animation-delay-2000"></div>
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-indigo-200 rounded-full mix-blend-multiply filter blur-3xl opacity-50 animate-float animation-delay-4000"></div>
      </div>

      <div className="max-w-2xl w-full pt-16 relative z-10">
        <div className="text-center mb-8">
          <div className="w-24 h-24 bg-gradient-to-r from-purple-500 to-pink-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-2xl transform hover:scale-105 transition-transform duration-300">
            <svg className="w-12 h-12 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent mb-3">
            Admin Portal Registration
          </h1>
          <p className="text-gray-600 text-lg">
            {corporationExists === null 
              ? "Register your corporation or join existing one" 
              : corporationExists 
                ? "Add employee to existing corporation" 
                : "Register new corporation"}
          </p>
        </div>

        <div className="mb-8">
          <StepLabels />
          <StepIndicator />
        </div>

        <div className="bg-white/80 backdrop-blur-lg rounded-3xl shadow-2xl border border-white/20 p-8 transform hover:scale-[1.01] transition-all duration-500">
          <form onSubmit={handleSubmit}>
            {currentStep === 1 && (
              <div className="space-y-6 animate-fadeIn">
                <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
                  <svg className="w-6 h-6 mr-3 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                  {corporationExists === null ? 'Check Corporation' : 
                   corporationExists ? 'Existing Corporation' : 'New Corporation Details'}
                </h2>
                
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Corporation ID *</label>
                  <input
                    type="text"
                    name="corporation_id"
                    value={formData.corporation_id}
                    onChange={(e) => handleInputChange(e)}
                    className="w-full px-4 py-3 bg-white/50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-300 placeholder-gray-400"
                    placeholder="e.g., CORP001"
                    required
                    disabled={corporationExists !== null}
                  />
                </div>

                {corporationExists === false && (
                  <>
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">Corporation Name *</label>
                      <input
                        type="text"
                        name="corporation_name"
                        value={formData.corporation_name}
                        onChange={(e) => handleInputChange(e)}
                        className="w-full px-4 py-3 bg-white/50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-300 placeholder-gray-400"
                        placeholder="e.g., Vadodara Traffic Department"
                        required
                      />
                    </div>

                    <div className="space-y-4">
                      <label className="block text-sm font-semibold text-gray-700">Corporation Address *</label>
                      <input
                        type="text"
                        name="address"
                        value={formData.corporation_location.address}
                        onChange={(e) => handleInputChange(e, 'corporation_location')}
                        className="w-full px-4 py-3 bg-white/50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-300 placeholder-gray-400"
                        placeholder="Street Address"
                        required
                      />
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <input
                          type="text"
                          name="city"
                          value={formData.corporation_location.city}
                          onChange={(e) => handleInputChange(e, 'corporation_location')}
                          className="px-4 py-3 bg-white/50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-300 placeholder-gray-400"
                          placeholder="City"
                          required
                        />
                        <input
                          type="text"
                          name="state"
                          value={formData.corporation_location.state}
                          onChange={(e) => handleInputChange(e, 'corporation_location')}
                          className="px-4 py-3 bg-white/50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-300 placeholder-gray-400"
                          placeholder="State"
                          required
                        />
                        <input
                          type="text"
                          name="pincode"
                          value={formData.corporation_location.pincode}
                          onChange={(e) => handleInputChange(e, 'corporation_location')}
                          className="px-4 py-3 bg-white/50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-300 placeholder-gray-400"
                          placeholder="Pincode"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Contact Phone</label>
                        <input
                          type="text"
                          name="phone"
                          value={formData.contact_info.phone}
                          onChange={(e) => handleInputChange(e, 'contact_info')}
                          className="w-full px-4 py-3 bg-white/50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-300 placeholder-gray-400"
                          placeholder="Phone number"
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="block text-sm font-semibold text-gray-700 mb-2">Contact Email</label>
                        <input
                          type="email"
                          name="email"
                          value={formData.contact_info.email}
                          onChange={(e) => handleInputChange(e, 'contact_info')}
                          className="w-full px-4 py-3 bg-white/50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-purple-500 focus:border-transparent transition-all duration-300 placeholder-gray-400"
                          placeholder="Corporation email"
                        />
                      </div>
                    </div>
                  </>
                )}

                {corporationExists !== null && (
                  <div className={`p-4 rounded-2xl border ${
                    corporationExists 
                      ? 'bg-green-50 border-green-200' 
                      : 'bg-blue-50 border-blue-200'
                  }`}>
                    <div className="flex items-start">
                      <svg className={`w-5 h-5 mr-3 mt-0.5 flex-shrink-0 ${
                        corporationExists ? 'text-green-500' : 'text-blue-500'
                      }`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <div>
                        <p className={`text-sm font-medium ${
                          corporationExists ? 'text-green-700' : 'text-blue-700'
                        }`}>
                          {corporationExists 
                            ? 'Existing Corporation Found' 
                            : 'New Corporation Registration'}
                        </p>
                        <p className={`text-xs mt-1 ${
                          corporationExists ? 'text-green-600' : 'text-blue-600'
                        }`}>
                          {corporationExists
                            ? 'You are adding an employee to an existing corporation.'
                            : 'You are registering a new corporation with the first employee as Super Admin.'}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {currentStep === 2 && (
              <div className="space-y-6 animate-fadeIn">
                <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
                  <svg className="w-6 h-6 mr-3 text-pink-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  Employee Information
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Full Name *</label>
                    <input
                      type="text"
                      name="name"
                      value={formData.employee_details.name}
                      onChange={(e) => handleInputChange(e, 'employee_details')}
                      className="w-full px-4 py-3 bg-white/50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-all duration-300 placeholder-gray-400"
                      placeholder="Employee full name"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Email *</label>
                    <input
                      type="email"
                      name="email"
                      value={formData.employee_details.email}
                      onChange={(e) => handleInputChange(e, 'employee_details')}
                      className="w-full px-4 py-3 bg-white/50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-all duration-300 placeholder-gray-400"
                      placeholder="Employee email"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Phone Number *</label>
                    <input
                      type="tel"
                      name="phone_number"
                      value={formData.employee_details.phone_number}
                      onChange={(e) => handleInputChange(e, 'employee_details')}
                      className="w-full px-4 py-3 bg-white/50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-all duration-300 placeholder-gray-400"
                      placeholder="Employee phone number"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Designation *</label>
                    <input
                      type="text"
                      name="designation"
                      value={formData.employee_details.designation}
                      onChange={(e) => handleInputChange(e, 'employee_details')}
                      className="w-full px-4 py-3 bg-white/50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-all duration-300 placeholder-gray-400"
                      placeholder="e.g., Traffic Commissioner"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">Department *</label>
                  <input
                    type="text"
                    name="department"
                    value={formData.employee_details.department}
                    onChange={(e) => handleInputChange(e, 'employee_details')}
                    className="w-full px-4 py-3 bg-white/50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-all duration-300 placeholder-gray-400"
                    placeholder="e.g., Traffic Police"
                    required
                  />
                </div>
              </div>
            )}

            {currentStep === 3 && (
              <div className="space-y-6 animate-fadeIn">
                <h2 className="text-2xl font-bold text-gray-800 mb-6 flex items-center">
                  <svg className="w-6 h-6 mr-3 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  Security Settings
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Password *</label>
                    <input
                      type="password"
                      name="password"
                      value={formData.employee_details.password}
                      onChange={(e) => handleInputChange(e, 'employee_details')}
                      className="w-full px-4 py-3 bg-white/50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-300 placeholder-gray-400"
                      placeholder="Enter password"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-gray-700 mb-2">Confirm Password *</label>
                    <input
                      type="password"
                      name="confirm_password"
                      value={formData.employee_details.confirm_password}
                      onChange={(e) => handleInputChange(e, 'employee_details')}
                      className="w-full px-4 py-3 bg-white/50 border border-gray-200 rounded-2xl focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all duration-300 placeholder-gray-400"
                      placeholder="Confirm password"
                      required
                    />
                  </div>
                </div>

                <div className="p-4 bg-blue-50 rounded-2xl border border-blue-200">
                  <div className="flex items-start">
                    <svg className="w-5 h-5 text-blue-500 mr-3 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <div>
                      <p className="text-sm text-blue-700 font-medium">Security Notice</p>
                      <p className="text-xs text-blue-600 mt-1">
                        {corporationExists
                          ? 'This employee will be added as an Admin to the existing corporation.'
                          : 'Your first employee will be registered as a Super Admin with full system access.'}
                        Make sure to use a strong, unique password.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-2xl flex items-center animate-shake">
                <svg className="w-5 h-5 text-red-500 mr-2 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="text-red-700 text-sm font-medium">{error}</span>
              </div>
            )}

            {success && (
              <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded-2xl flex items-center animate-bounceIn">
                <svg className="w-5 h-5 text-green-500 mr-2 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="text-green-700 text-sm font-medium">{success}</span>
              </div>
            )}

            <div className="flex justify-between mt-8">
              {currentStep > 1 ? (
                <button
                  type="button"
                  onClick={prevStep}
                  className="px-8 py-3 border border-gray-300 text-gray-700 font-semibold rounded-2xl hover:bg-gray-50 transition-all duration-300 flex items-center"
                >
                  <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
                  </svg>
                  Previous
                </button>
              ) : (
                <div></div>
              )}

              {currentStep < 3 ? (
                <button
                  type="button"
                  onClick={nextStep}
                  disabled={checkingCorporation}
                  className="px-8 py-3 bg-gradient-to-r from-purple-500 to-pink-500 text-white font-semibold rounded-2xl shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 transition-all duration-300 disabled:opacity-50 disabled:transform-none disabled:hover:shadow-lg flex items-center"
                >
                  {checkingCorporation ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                      Checking...
                    </>
                  ) : (
                    <>
                      Next
                      <svg className="w-5 h-5 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
                      </svg>
                    </>
                  )}
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={loading}
                  className="px-8 py-3 bg-gradient-to-r from-green-500 to-blue-500 hover:from-green-600 hover:to-blue-600 text-white font-semibold rounded-2xl shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 transition-all duration-300 disabled:opacity-50 disabled:transform-none disabled:hover:shadow-lg flex items-center"
                >
                  {loading ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                      {corporationExists ? 'Adding Employee...' : 'Registering...'}
                    </>
                  ) : (
                    <>
                      <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                      </svg>
                      {corporationExists ? 'Add Employee' : 'Complete Registration'}
                    </>
                  )}
                </button>
              )}
            </div>
          </form>

          <div className="mt-6 text-center">
            <p className="text-gray-600">
              Already have an account?{" "}
              <a href="/login" className="text-purple-600 font-semibold hover:text-purple-700 transition-colors duration-300">
                Admin Login
              </a>
            </p>
          </div>
        </div>
      </div>

      <style jsx>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px) rotate(0deg); }
          50% { transform: translateY(-20px) rotate(180deg); }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes bounceIn {
          0% { transform: scale(0.3); opacity: 0; }
          50% { transform: scale(1.05); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }
        .animate-float { animation: float 6s ease-in-out infinite; }
        .animate-fadeIn { animation: fadeIn 0.5s ease-out; }
        .animate-bounceIn { animation: bounceIn 0.6s ease-out; }
        .animate-shake { animation: shake 0.5s ease-in-out; }
        .animation-delay-2000 { animation-delay: 2s; }
        .animation-delay-4000 { animation-delay: 4s; }
      `}</style>
    </div>
  );
}