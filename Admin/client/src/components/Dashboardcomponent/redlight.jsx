// RedLightViolation.js

import React, { useState, useRef } from 'react';
import axios from 'axios';

const RedLightViolation = () => {
  const [videoFile, setVideoFile] = useState(null);
  const [videoUrl, setVideoUrl] = useState('');
  const [cloudinaryUrl, setCloudinaryUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadComplete, setUploadComplete] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [detectionResult, setDetectionResult] = useState(null);
  const [error, setError] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [useDirectLink, setUseDirectLink] = useState(false);
  const [directVideoUrl, setDirectVideoUrl] = useState('');

  const fileInputRef = useRef(null);

  // Cloudinary configuration
  const CLOUDINARY_URL = 'https://api.cloudinary.com/v1_1/doloiinmw/video/upload';
  const CLOUDINARY_UPLOAD_PRESET = 'traffic_videos';

  // Form data state
  const [formData, setFormData] = useState({
    video_path: '',
    stop_line_y: '',
    signal_status: {
      st_time: '00:00:00',
      signal_status: [
        { status: 'RED', start_time: '00:00:00', end_time: '00:00:20' }
      ]
    }
  });

  // Handle file selection
  const handleFileSelect = (file) => {
    if (!file) return;

    // Reset previous state
    setError('');
    setDetectionResult(null);
    setUploadComplete(false);
    setCloudinaryUrl('');
    setUploadProgress(0);
    setStatusMessage('');
    setUseDirectLink(false);

    // Validate file type
    const allowedTypes = ['video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/webm', 'video/mpeg'];
    const fileExtension = file.name.split('.').pop().toLowerCase();
    const allowedExtensions = ['mp4', 'mov', 'avi', 'webm', 'mpeg', 'mkv'];

    if (!allowedTypes.includes(file.type) && !allowedExtensions.includes(fileExtension)) {
      setError(`Unsupported file format. Please use: ${allowedExtensions.join(', ').toUpperCase()}`);
      return;
    }

    // Validate file size (max 100MB)
    const maxSize = 100 * 1024 * 1024;
    if (file.size > maxSize) {
      setError(`File is too large (${(file.size / (1024 * 1024)).toFixed(2)} MB). Maximum size is 100MB`);
      return;
    }

    setVideoFile(file);
    const url = URL.createObjectURL(file);
    setVideoUrl(url);
    setStatusMessage(`File selected: ${file.name} (${(file.size / (1024 * 1024)).toFixed(2)} MB)`);
  };

  // Handle drag and drop
  const handleDragOver = (e) => {
    e.preventDefault();
    setDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragOver(false);
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFileSelect(files[0]);
    }
  };

  // Handle file input change
  const handleFileInputChange = (e) => {
    const file = e.target.files[0];
    handleFileSelect(file);
  };

  // Upload to Cloudinary
  const handleUploadToCloudinary = async () => {
    if (!videoFile) {
      setError('Please select a video file first');
      return;
    }

    try {
      setUploading(true);
      setUploadProgress(0);
      setError('');
      setStatusMessage('Preparing upload...');

      const uploadFormData = new FormData();
      uploadFormData.append('file', videoFile);
      uploadFormData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
      uploadFormData.append('folder', 'redlight_violations');

      setStatusMessage('Uploading to Cloudinary...');

      const response = await axios.post(CLOUDINARY_URL, uploadFormData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setUploadProgress(percentCompleted);
          setStatusMessage(`Uploading: ${percentCompleted}%`);
        },
         
      });

      console.log('✅ Cloudinary upload successful:', response.data);
      
      const cloudinaryVideoUrl = response.data.secure_url;
      setCloudinaryUrl(cloudinaryVideoUrl);
      setFormData(prev => ({ ...prev, video_path: cloudinaryVideoUrl }));
      setUploadComplete(true);
      setStatusMessage('✅ Upload complete! You can now proceed with detection.');
      setError('');

    } catch (err) {
      console.error('❌ Cloudinary upload error:', err);
      
      let errorMessage = 'Upload failed: ';
      
      if (err.response) {
        if (err.response.status === 400) {
          if (err.response.data?.error?.message) {
            errorMessage += err.response.data.error.message;
          } else {
            errorMessage += 'Bad Request. Please check your Cloudinary configuration.';
          }
        } else if (err.response.status === 401) {
          errorMessage += 'Unauthorized. Your upload preset may require a signature.';
        } else if (err.response.status === 404) {
          errorMessage += 'Cloud name not found. Please verify "doloiinmw" is correct.';
        } else {
          errorMessage += `Server error (${err.response.status})`;
        }
      } else if (err.request) {
        errorMessage += 'No response from Cloudinary. Please check your internet connection.';
      } else {
        errorMessage += err.message;
      }
      
      setError(errorMessage);
      setStatusMessage('');
      setUploadComplete(false);
      
    } finally {
      setUploading(false);
    }
  };

  // Handle direct URL input
  const handleDirectUrlSubmit = () => {
    if (!directVideoUrl) {
      setError('Please enter a video URL');
      return;
    }

    // Basic URL validation
    try {
      new URL(directVideoUrl);
    } catch (err) {
      setError('Please enter a valid URL');
      return;
    }

    setFormData(prev => ({ ...prev, video_path: directVideoUrl }));
    setCloudinaryUrl(directVideoUrl);
    setUploadComplete(true);
    setStatusMessage('✅ Direct URL set! You can now proceed with detection.');
    setError('');
  };

  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (name === 'stop_line_y') {
      setFormData(prev => ({
        ...prev,
        [name]: parseInt(value) || ''
      }));
    } else if (name === 'st_time') {
      setFormData(prev => ({
        ...prev,
        signal_status: {
          ...prev.signal_status,
          st_time: value
        }
      }));
    }
  };

  const handleSignalStatusChange = (index, field, value) => {
    setFormData(prev => ({
      ...prev,
      signal_status: {
        ...prev.signal_status,
        signal_status: prev.signal_status.signal_status.map((signal, i) => 
          i === index ? { ...signal, [field]: value } : signal
        )
      }
    }));
  };

  const addSignalStatus = () => {
    setFormData(prev => ({
      ...prev,
      signal_status: {
        ...prev.signal_status,
        signal_status: [
          ...prev.signal_status.signal_status,
          { status: 'RED', start_time: '00:00:00', end_time: '00:00:00' }
        ]
      }
    }));
  };

  const removeSignalStatus = (index) => {
    if (formData.signal_status.signal_status.length > 1) {
      setFormData(prev => ({
        ...prev,
        signal_status: {
          ...prev.signal_status,
          signal_status: prev.signal_status.signal_status.filter((_, i) => i !== index)
        }
      }));
    }
  };

  // Detect red light violations
  const handleDetectViolations = async () => {
    if (!formData.video_path) {
      setError('Please upload a video or provide a direct URL first');
      return;
    }

    if (!formData.stop_line_y) {
      setError('Please provide stop line Y coordinate');
      return;
    }

    try {
      setDetecting(true);
      setError('');
      setStatusMessage('Running AI detection for red light violations...');

      const response = await axios.post(
        'http://localhost:8000/detect-lane-violation',
        formData,
        {
          headers: { 'Content-Type': 'application/json' },
          timeout: 120000,
        }
      );

      console.log('✅ Detection complete:', response.data);
      setDetectionResult(response.data);
      setStatusMessage('✅ Detection complete!');
      navigate('/memomanag');

    } catch (err) {
      console.error('❌ Detection error:', err);
      
      let errorMessage = 'Detection failed: ';
      
      if (err.code === 'ECONNREFUSED' || err.message.includes('Network Error')) {
        errorMessage += 'Cannot connect to detection server. Please ensure your backend is running on http://localhost:8000';
      } else if (err.response) {
        errorMessage += err.response.data?.message || err.response.data?.error || `Server error (${err.response.status})`;
      } else {
        errorMessage += err.message;
      }
      
      setError(errorMessage);
      setStatusMessage('');
      
    } finally {
      setDetecting(false);
    }
  };

  // Reset everything
  const resetAll = () => {
    setVideoFile(null);
    setVideoUrl('');
    setCloudinaryUrl('');
    setUploadComplete(false);
    setDetectionResult(null);
    setError('');
    setUploadProgress(0);
    setStatusMessage('');
    setUseDirectLink(false);
    setDirectVideoUrl('');
    
    setFormData({
      video_path: '',
      stop_line_y: '',
      signal_status: {
        st_time: '00:00:00',
        signal_status: [
          { status: 'RED', start_time: '00:00:00', end_time: '00:00:20' }
        ]
      }
    });
    
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
    }
    
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Toggle between upload and direct URL
  const toggleInputMethod = () => {
    setUseDirectLink(!useDirectLink);
    setError('');
    setStatusMessage('');
    setFormData(prev => ({ ...prev, video_path: '' }));
    setCloudinaryUrl('');
    setUploadComplete(false);
  };

  // Styles
  const styles = {
    container: {
      maxWidth: '1000px',
      margin: '100px auto 40px auto',
      padding: '24px',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    },
    header: {
      textAlign: 'center',
      marginBottom: '40px'
    },
    title: {
      fontSize: '42px',
      fontWeight: 'bold',
      background: 'linear-gradient(135deg, #dc2626 0%, #ea580c 100%)',
      backgroundClip: 'text',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      marginBottom: '12px'
    },
    subtitle: {
      fontSize: '16px',
      color: '#6b7280',
      maxWidth: '600px',
      margin: '0 auto'
    },
    card: {
      backgroundColor: 'white',
      borderRadius: '20px',
      padding: '32px',
      marginBottom: '24px',
      boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
      border: '1px solid #e5e7eb'
    },
    videoSection: {
      marginBottom: '32px'
    },
    methodToggle: {
      display: 'flex',
      gap: '16px',
      marginBottom: '24px',
      backgroundColor: '#f8fafc',
      padding: '16px',
      borderRadius: '12px',
      border: '1px solid #e2e8f0'
    },
    toggleButton: {
      flex: 1,
      padding: '12px 20px',
      border: '2px solid #e5e7eb',
      borderRadius: '10px',
      backgroundColor: 'white',
      cursor: 'pointer',
      fontSize: '14px',
      fontWeight: '600',
      transition: 'all 0.3s ease',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '8px'
    },
    activeToggle: {
      borderColor: '#dc2626',
      backgroundColor: '#fef2f2',
      color: '#dc2626'
    },
    dragDropArea: {
      border: `3px dashed ${dragOver ? '#dc2626' : '#d1d5db'}`,
      borderRadius: '16px',
      padding: '60px 40px',
      backgroundColor: dragOver ? '#fef2f2' : '#fafbfc',
      transition: 'all 0.3s ease',
      cursor: 'pointer',
      textAlign: 'center'
    },
    uploadIcon: {
      width: '80px',
      height: '80px',
      color: '#9ca3af',
      margin: '0 auto 20px'
    },
    uploadText: {
      fontSize: '20px',
      fontWeight: '600',
      color: '#374151',
      marginBottom: '8px'
    },
    uploadSubtext: {
      fontSize: '14px',
      color: '#6b7280',
      marginBottom: '20px'
    },
    browseButton: {
      padding: '14px 32px',
      backgroundColor: '#dc2626',
      color: 'white',
      border: 'none',
      borderRadius: '12px',
      fontSize: '16px',
      fontWeight: '600',
      cursor: 'pointer',
      transition: 'all 0.3s ease',
      boxShadow: '0 4px 15px rgba(220, 38, 38, 0.4)'
    },
    directUrlSection: {
      backgroundColor: '#f8fafc',
      padding: '24px',
      borderRadius: '12px',
      border: '1px solid #e2e8f0'
    },
    directUrlInput: {
      width: '100%',
      padding: '14px',
      border: '2px solid #e2e8f0',
      borderRadius: '10px',
      fontSize: '16px',
      marginBottom: '16px',
      boxSizing: 'border-box'
    },
    directUrlButton: {
      padding: '14px 24px',
      backgroundColor: '#dc2626',
      color: 'white',
      border: 'none',
      borderRadius: '10px',
      fontSize: '16px',
      fontWeight: '600',
      cursor: 'pointer',
      transition: 'all 0.3s ease'
    },
    videoContainer: {
      borderRadius: '16px',
      overflow: 'hidden',
      backgroundColor: '#000',
      marginBottom: '24px'
    },
    video: {
      width: '100%',
      maxHeight: '500px',
      display: 'block'
    },
    fileInfo: {
      backgroundColor: '#f0f4ff',
      border: '1px solid #c7d2fe',
      borderRadius: '12px',
      padding: '16px',
      marginBottom: '20px',
      fontSize: '14px',
      color: '#4338ca'
    },
    buttonContainer: {
      display: 'flex',
      gap: '12px',
      flexWrap: 'wrap'
    },
    button: {
      flex: '1',
      minWidth: '180px',
      padding: '16px 24px',
      borderRadius: '12px',
      border: 'none',
      fontSize: '16px',
      fontWeight: '600',
      cursor: 'pointer',
      transition: 'all 0.3s ease',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: '8px'
    },
    primaryButton: {
      backgroundColor: '#dc2626',
      color: 'white',
      boxShadow: '0 4px 15px rgba(220, 38, 38, 0.4)'
    },
    successButton: {
      backgroundColor: '#10b981',
      color: 'white',
      boxShadow: '0 4px 15px rgba(16, 185, 129, 0.4)'
    },
    secondaryButton: {
      backgroundColor: 'transparent',
      color: '#6b7280',
      border: '2px solid #e5e7eb'
    },
    disabledButton: {
      backgroundColor: '#d1d5db',
      color: '#9ca3af',
      cursor: 'not-allowed',
      boxShadow: 'none'
    },
    progressContainer: {
      marginTop: '20px',
      marginBottom: '20px'
    },
    progressBar: {
      width: '100%',
      height: '10px',
      backgroundColor: '#e5e7eb',
      borderRadius: '10px',
      overflow: 'hidden'
    },
    progressFill: {
      height: '100%',
      background: 'linear-gradient(90deg, #dc2626 0%, #ea580c 100%)',
      transition: 'width 0.3s ease',
      borderRadius: '10px'
    },
    progressText: {
      textAlign: 'center',
      fontSize: '14px',
      color: '#6b7280',
      marginTop: '8px'
    },
    statusMessage: {
      backgroundColor: '#eff6ff',
      border: '1px solid #bfdbfe',
      borderRadius: '12px',
      padding: '16px',
      marginBottom: '20px',
      fontSize: '14px',
      color: '#1e40af',
      display: 'flex',
      alignItems: 'center',
      gap: '10px'
    },
    errorMessage: {
      backgroundColor: '#fef2f2',
      border: '1px solid #fecaca',
      borderRadius: '12px',
      padding: '16px',
      marginBottom: '20px',
      fontSize: '14px',
      color: '#dc2626',
      display: 'flex',
      alignItems: 'center',
      gap: '10px'
    },
    formSection: {
      marginTop: '32px'
    },
    formGroup: {
      marginBottom: '24px'
    },
    label: {
      display: 'block',
      marginBottom: '8px',
      fontWeight: '600',
      color: '#374151',
      fontSize: '14px'
    },
    input: {
      width: '100%',
      padding: '12px',
      border: '2px solid #e5e7eb',
      borderRadius: '8px',
      fontSize: '16px',
      boxSizing: 'border-box',
      transition: 'border-color 0.3s ease'
    },
    signalRow: {
      display: 'flex',
      gap: '12px',
      marginBottom: '16px',
      alignItems: 'end',
      padding: '16px',
      backgroundColor: '#f8fafc',
      borderRadius: '8px',
      border: '1px solid #e2e8f0'
    },
    signalInput: {
      flex: 1
    },
    addButton: {
      backgroundColor: '#10b981',
      color: 'white',
      border: 'none',
      borderRadius: '8px',
      padding: '10px 16px',
      fontSize: '14px',
      fontWeight: '600',
      cursor: 'pointer',
      marginBottom: '16px'
    },
    removeButton: {
      backgroundColor: '#dc2626',
      color: 'white',
      border: 'none',
      borderRadius: '6px',
      padding: '8px 12px',
      fontSize: '12px',
      cursor: 'pointer',
      height: 'fit-content'
    },
    sectionTitle: {
      fontSize: '18px',
      fontWeight: '600',
      color: '#1f2937',
      marginBottom: '16px',
      paddingBottom: '8px',
      borderBottom: '2px solid #e5e7eb'
    },
    resultCard: {
      marginTop: '24px'
    },
    resultTitle: {
      fontSize: '24px',
      fontWeight: 'bold',
      color: '#1f2937',
      marginBottom: '20px',
      display: 'flex',
      alignItems: 'center',
      gap: '10px'
    },
    violationCard: {
      backgroundColor: '#fef2f2',
      border: '2px solid #fecaca',
      borderRadius: '16px',
      padding: '24px'
    },
    noViolationCard: {
      backgroundColor: '#f0fdf4',
      border: '2px solid #bbf7d0',
      borderRadius: '16px',
      padding: '24px'
    },
    violationTitle: {
      fontSize: '20px',
      fontWeight: 'bold',
      color: '#dc2626',
      marginBottom: '16px',
      display: 'flex',
      alignItems: 'center',
      gap: '8px'
    },
    noViolationTitle: {
      fontSize: '20px',
      fontWeight: 'bold',
      color: '#16a34a',
      marginBottom: '16px',
      display: 'flex',
      alignItems: 'center',
      gap: '8px'
    },
    detailText: {
      fontSize: '15px',
      marginBottom: '8px',
      color: '#374151'
    },
    spinner: {
      width: '20px',
      height: '20px',
      border: '3px solid rgba(255, 255, 255, 0.3)',
      borderTop: '3px solid white',
      borderRadius: '50%',
      animation: 'spin 1s linear infinite'
    },
    instructions: {
      textAlign: 'center',
      marginTop: '40px',
      paddingTop: '24px',
      borderTop: '1px solid #e5e7eb',
      color: '#6b7280',
      fontSize: '14px'
    }
  };

  // Icon components
  const VideoIcon = () => (
    <svg style={styles.uploadIcon} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
    </svg>
  );

  const UploadIcon = () => (
    <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
    </svg>
  );

  const LinkIcon = () => (
    <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
    </svg>
  );

  const CheckIcon = () => (
    <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
    </svg>
  );

  const SearchIcon = () => (
    <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
  );

  const ResetIcon = () => (
    <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
    </svg>
  );

  const WarningIcon = () => (
    <svg width="24" height="24" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-1.964-1.333-2.732 0L3.35 16c-.77 1.333.192 3 1.732 3z" />
    </svg>
  );

  const SuccessCheckIcon = () => (
    <svg width="24" height="24" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );

  const InfoIcon = () => (
    <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <h1 style={styles.title}>🚦 Red Light Violation Detector</h1>
        <p style={styles.subtitle}>
          Upload video or provide URL → Configure signal timing → AI detects red light violations
        </p>
      </div>

      {/* Main Card */}
      <div style={styles.card}>
        {/* Video Input Section */}
        <div style={styles.videoSection}>
          {/* Method Toggle */}
          <div style={styles.methodToggle}>
            <button
              style={{
                ...styles.toggleButton,
                ...(!useDirectLink ? styles.activeToggle : {})
              }}
              onClick={() => toggleInputMethod()}
            >
              <UploadIcon />
              Upload Video
            </button>
            <button
              style={{
                ...styles.toggleButton,
                ...(useDirectLink ? styles.activeToggle : {})
              }}
              onClick={() => toggleInputMethod()}
            >
              <LinkIcon />
              Direct URL
            </button>
          </div>

          {!useDirectLink ? (
            // Upload Section
            <>
              {!videoFile ? (
                <div
                  style={styles.dragDropArea}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <VideoIcon />
                  <div style={styles.uploadText}>Drag & drop your video here</div>
                  <div style={styles.uploadSubtext}>
                    or click to browse files
                  </div>
                  <button style={styles.browseButton}>
                    Choose Video File
                  </button>
                  <div style={{ marginTop: '20px', fontSize: '12px', color: '#9ca3af' }}>
                    Supported: MP4, MOV, AVI, WebM • Max: 100MB
                  </div>
                </div>
              ) : (
                // Video Preview & Upload Controls
                <>
                  <div style={styles.videoContainer}>
                    <video src={videoUrl} style={styles.video} controls />
                  </div>

                  <div style={styles.fileInfo}>
                    <div style={{ fontWeight: '600', marginBottom: '4px' }}>
                      📁 {videoFile.name}
                    </div>
                    <div style={{ fontSize: '13px' }}>
                      Size: {(videoFile.size / (1024 * 1024)).toFixed(2)} MB • 
                      Type: {videoFile.type || 'video'}
                    </div>
                  </div>

                  {/* Upload Button */}
                  {!uploadComplete && (
                    <div style={styles.buttonContainer}>
                      <button
                        style={{
                          ...styles.button,
                          ...(uploading ? styles.disabledButton : styles.primaryButton)
                        }}
                        onClick={handleUploadToCloudinary}
                        disabled={uploading}
                      >
                        {uploading ? (
                          <>
                            <div style={styles.spinner} />
                            Uploading...
                          </>
                        ) : (
                          <>
                            <UploadIcon />
                            Upload to Cloudinary
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </>
              )}

              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileInputChange}
                accept="video/*"
                style={{ display: 'none' }}
              />
            </>
          ) : (
            // Direct URL Section
            <div style={styles.directUrlSection}>
              <input
                type="url"
                placeholder="https://example.com/video.mp4"
                value={directVideoUrl}
                onChange={(e) => setDirectVideoUrl(e.target.value)}
                style={styles.directUrlInput}
              />
              <button
                style={styles.directUrlButton}
                onClick={handleDirectUrlSubmit}
              >
                <CheckIcon />
                Use This URL
              </button>
              <div style={{ fontSize: '12px', color: '#6b7280', marginTop: '8px' }}>
                Enter a direct URL to your video file (MP4, MOV, AVI, etc.)
              </div>
            </div>
          )}

          {/* Status Message */}
          {statusMessage && (
            <div style={styles.statusMessage}>
              <InfoIcon />
              {statusMessage}
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div style={styles.errorMessage}>
              <WarningIcon />
              {error}
            </div>
          )}

          {/* Progress Bar */}
          {uploading && uploadProgress > 0 && (
            <div style={styles.progressContainer}>
              <div style={styles.progressBar}>
                <div style={{ ...styles.progressFill, width: `${uploadProgress}%` }} />
              </div>
              <div style={styles.progressText}>
                Uploading: {uploadProgress}%
              </div>
            </div>
          )}
        </div>

        {/* Configuration Form */}
        {(uploadComplete || useDirectLink) && (
          <div style={styles.formSection}>
            <h3 style={styles.sectionTitle}>Signal Configuration</h3>
            
            <div style={styles.formGroup}>
              <label style={styles.label}>Stop Line Y Coordinate:</label>
              <input
                type="number"
                name="stop_line_y"
                value={formData.stop_line_y}
                onChange={handleInputChange}
                placeholder="800"
                style={styles.input}
                required
              />
            </div>

            <div style={styles.formGroup}>
              <label style={styles.label}>Signal Start Time:</label>
              <input
                type="text"
                name="st_time"
                value={formData.signal_status.st_time}
                onChange={handleInputChange}
                placeholder="00:00:00"
                style={styles.input}
                required
              />
            </div>

            <div style={styles.formGroup}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label style={styles.label}>Signal Status Timeline:</label>
                <button 
                  type="button" 
                  onClick={addSignalStatus}
                  style={styles.addButton}
                >
                  + Add Signal
                </button>
              </div>
              
              {formData.signal_status.signal_status.map((signal, index) => (
                <div key={index} style={styles.signalRow}>
                  <div style={styles.signalInput}>
                    <label style={styles.label}>Status:</label>
                    <select
                      value={signal.status}
                      onChange={(e) => handleSignalStatusChange(index, 'status', e.target.value)}
                      style={styles.input}
                      required
                    >
                      <option value="RED">🔴 RED</option>
                      <option value="GREEN">🟢 GREEN</option>
                      <option value="YELLOW">🟡 YELLOW</option>
                    </select>
                  </div>
                  
                  <div style={styles.signalInput}>
                    <label style={styles.label}>Start Time:</label>
                    <input
                      type="text"
                      value={signal.start_time}
                      onChange={(e) => handleSignalStatusChange(index, 'start_time', e.target.value)}
                      placeholder="00:00:00"
                      style={styles.input}
                      required
                    />
                  </div>
                  
                  <div style={styles.signalInput}>
                    <label style={styles.label}>End Time:</label>
                    <input
                      type="text"
                      value={signal.end_time}
                      onChange={(e) => handleSignalStatusChange(index, 'end_time', e.target.value)}
                      placeholder="00:00:20"
                      style={styles.input}
                      required
                    />
                  </div>
                  
                  <button
                    type="button"
                    onClick={() => removeSignalStatus(index)}
                    style={styles.removeButton}
                    disabled={formData.signal_status.signal_status.length === 1}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>

            {/* Action Buttons */}
            <div style={styles.buttonContainer}>
              <button
                style={{
                  ...styles.button,
                  ...(detecting ? styles.disabledButton : styles.successButton)
                }}
                onClick={handleDetectViolations}
                disabled={detecting}
              >
                {detecting ? (
                  <>
                    <div style={styles.spinner} />
                    Detecting Violations...
                  </>
                ) : (
                  <>
                    <SearchIcon />
                    Detect Red Light Violations
                  </>
                )}
              </button>

              <button
                style={{ ...styles.button, ...styles.secondaryButton }}
                onClick={resetAll}
                disabled={uploading || detecting}
              >
                <ResetIcon />
                Reset All
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Results Section */}
      {detectionResult && (
        <div style={{ ...styles.card, ...styles.resultCard }}>
          <h3 style={styles.resultTitle}>
            <SuccessCheckIcon />
            Detection Results
          </h3>

          {detectionResult.violations_detected ? (
            <div style={styles.violationCard}>
              <h4 style={styles.violationTitle}>
                <WarningIcon />
                Red Light Violations Detected!
              </h4>
              <div style={styles.detailText}>
                <strong>Violations Found:</strong> {detectionResult.violation_count || 1}
              </div>
              <div style={styles.detailText}>
                <strong>Confidence:</strong> {detectionResult.confidence || 'High'}
              </div>
              <div style={styles.detailText}>
                <strong>Detected At:</strong> {new Date().toLocaleString()}
              </div>
            </div>
          ) : (
            <div style={styles.noViolationCard}>
              <h4 style={styles.noViolationTitle}>
                <CheckIcon />
                No Red Light Violations Found
              </h4>
              <div style={styles.detailText}>
                All vehicles respected the traffic signals.
              </div>
            </div>
          )}

          {/* Additional Details */}
          {detectionResult.detections && (
            <details style={{ marginTop: '20px' }}>
              <summary style={{ cursor: 'pointer', fontWeight: '600', padding: '10px 0' }}>
                View Detailed Analysis
              </summary>
              <pre style={{
                backgroundColor: '#f8fafc',
                padding: '16px',
                borderRadius: '8px',
                fontSize: '12px',
                overflow: 'auto',
                marginTop: '10px'
              }}>
                {JSON.stringify(detectionResult.detections, null, 2)}
              </pre>
            </details>
          )}
        </div>
      )}

      {/* Instructions */}
      <div style={styles.instructions}>
        <p style={{ fontWeight: '600', marginBottom: '8px' }}>
          💡 How it works
        </p>
        <p>
          1. Upload video or provide URL → 2. Configure signal timing → 3. AI analyzes for violations → 4. Get instant results
        </p>
        <p style={{ fontSize: '12px', marginTop: '12px', color: '#9ca3af' }}>
          Backend must be running on localhost:8000 • Cloudinary preset: {CLOUDINARY_UPLOAD_PRESET}
        </p>
      </div>

      {/* CSS Animations */}
      <style>
        {`
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}
      </style>
    </div>
  );
};

export default RedLightViolation;