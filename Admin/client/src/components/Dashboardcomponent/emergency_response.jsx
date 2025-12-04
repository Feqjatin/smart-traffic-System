import React, { useState, useRef } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';

const EmergencyResponse = () => {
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
  const [inputMethod, setInputMethod] = useState('upload'); // 'upload' or 'link'
  const [videoLink, setVideoLink] = useState('');

  const fileInputRef = useRef(null);
  const navigate = useNavigate();

  // Cloudinary configuration
  const CLOUDINARY_URL = 'https://api.cloudinary.com/v1_1/doloiinmw/video/upload';
  const CLOUDINARY_UPLOAD_PRESET = 'traffic_videos';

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

    // Validate file type
    const allowedTypes = ['video/mp4', 'video/quicktime', 'video/x-msvideo', 'video/webm', 'video/mpeg'];
    const fileExtension = file.name.split('.').pop().toLowerCase();
    const allowedExtensions = ['mp4', 'mov', 'avi', 'webm', 'mpeg', 'mkv'];

    if (!allowedTypes.includes(file.type) && !allowedExtensions.includes(fileExtension)) {
      setError(`Unsupported file format. Please use: ${allowedExtensions.join(', ').toUpperCase()}`);
      return;
    }

    // Validate file size (max 100MB)
    const maxSize = 100 * 1024 * 1024; // 100MB in bytes
    if (file.size > maxSize) {
      setError(`File is too large (${(file.size / (1024 * 1024)).toFixed(2)} MB). Maximum size is 100MB`);
      return;
    }

    setVideoFile(file);
    const url = URL.createObjectURL(file);
    setVideoUrl(url);
    setStatusMessage(`File selected: ${file.name} (${(file.size / (1024 * 1024)).toFixed(2)} MB)`);
  };

  // Handle link input change
  const handleLinkChange = (e) => {
    const link = e.target.value;
    setVideoLink(link);
    
    // Reset states when link changes
    if (link) {
      setError('');
      setUploadComplete(false);
      setStatusMessage('');
    }
  };

  // Validate video link
  const validateVideoLink = (link) => {
    if (!link) {
      return 'Please enter a video URL';
    }

    try {
      const url = new URL(link);
      
      // Check if it's a valid video URL
      const videoExtensions = ['.mp4', '.mov', '.avi', '.webm', '.mpeg', '.mkv'];
      const hasVideoExtension = videoExtensions.some(ext => 
        url.pathname.toLowerCase().endsWith(ext)
      );

      const videoDomains = ['youtube.com', 'youtu.be', 'vimeo.com', 'dailymotion.com', 'cloudinary.com', 'aws.amazon.com', 'storage.googleapis.com'];
      const hasVideoDomain = videoDomains.some(domain => url.hostname.includes(domain));

      if (!hasVideoExtension && !hasVideoDomain) {
        return 'Please enter a valid video URL (MP4, MOV, AVI, WebM, or supported platforms like YouTube, Vimeo)';
      }

      return null;
    } catch (error) {
      return 'Please enter a valid URL';
    }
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

  // Upload to Cloudinary or validate link
  const handleUploadToCloudinary = async () => {
    if (inputMethod === 'upload') {
      if (!videoFile) {
        setError('Please select a video file first');
        return;
      }
    } else {
      // For link method, validate the link
      const linkError = validateVideoLink(videoLink);
      if (linkError) {
        setError(linkError);
        return;
      }
      setCloudinaryUrl(videoLink);
      setUploadComplete(true);
      setStatusMessage('✅ Video link validated! You can now proceed with detection.');
      return;
    }

    try {
      setUploading(true);
      setUploadProgress(0);
      setError('');
      setStatusMessage('Preparing upload...');

      const formData = new FormData();
      formData.append('file', videoFile);
      formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
      formData.append('folder', 'emergency_detection');

      setStatusMessage('Uploading to Cloudinary...');

      const response = await axios.post(CLOUDINARY_URL, formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        onUploadProgress: (progressEvent) => {
          const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          setUploadProgress(percentCompleted);
          setStatusMessage(`Uploading: ${percentCompleted}%`);
        },
        timeout: 300000,
      });

      console.log('✅ Cloudinary upload successful:', response.data);
      
      setCloudinaryUrl(response.data.secure_url);
      setUploadComplete(true);
      setStatusMessage('✅ Upload complete! You can now proceed with emergency detection.');
      setError('');

    } catch (err) {
      console.error('❌ Cloudinary upload error:', err);
      
      let errorMessage = 'Upload failed: ';
      
      if (err.response) {
        if (err.response.status === 400) {
          if (err.response.data?.error?.message) {
            errorMessage += err.response.data.error.message;
            if (err.response.data.error.message.includes('Invalid upload preset')) {
              errorMessage += '. Please verify that the upload preset "' + CLOUDINARY_UPLOAD_PRESET + '" exists in your Cloudinary dashboard.';
            }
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

  // Detect emergency vehicles
  const handleDetectEmergency = async () => {
    let videoPath = '';

    if (inputMethod === 'upload') {
      if (!cloudinaryUrl) {
        setError('Please upload the video first');
        return;
      }
      videoPath = cloudinaryUrl;
    } else {
      const linkError = validateVideoLink(videoLink);
      if (linkError) {
        setError(linkError);
        return;
      }
      videoPath = videoLink;
    }

    try {
      setDetecting(true);
      setError('');
      setStatusMessage('Scanning for emergency vehicles...');

      // Correct request format with video_path object
      const requestData = {
        video_path: videoPath
      };

      console.log('Sending request:', requestData);

      const response = await axios.post(
        'http://localhost:8000/detect-emergency',
        requestData, // Send as object with video_path property
        {
          headers: { 'Content-Type': 'application/json' },
          timeout: 120000,
        }
      );

      console.log('✅ Emergency detection complete:', response.data);
      setDetectionResult(response.data);
      setStatusMessage('✅ Emergency detection complete!');

    } catch (err) {
      console.error('❌ Detection error:', err);
      
      let errorMessage = 'Emergency detection failed: ';
      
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
    setVideoLink('');
    setUploadComplete(false);
    setDetectionResult(null);
    setError('');
    setUploadProgress(0);
    setStatusMessage('');
    
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
    }
    
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Switch input method
  const switchInputMethod = (method) => {
    setInputMethod(method);
    resetAll();
  };

  // Styles
  const styles = {
    container: {
      maxWidth: '1000px',
      margin: '80px auto 40px auto',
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
    methodSelector: {
      display: 'flex',
      gap: '12px',
      marginBottom: '24px',
      backgroundColor: '#f8fafc',
      padding: '8px',
      borderRadius: '12px'
    },
    methodButton: {
      flex: 1,
      padding: '12px 16px',
      border: 'none',
      borderRadius: '8px',
      fontSize: '14px',
      fontWeight: '600',
      cursor: 'pointer',
      transition: 'all 0.3s ease',
      backgroundColor: 'transparent',
      color: '#6b7280'
    },
    activeMethodButton: {
      backgroundColor: 'white',
      color: '#dc2626',
      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)'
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
    linkInputContainer: {
      marginBottom: '24px'
    },
    linkInput: {
      width: '100%',
      padding: '16px',
      border: '2px solid #e5e7eb',
      borderRadius: '12px',
      fontSize: '16px',
      transition: 'all 0.3s ease',
      boxSizing: 'border-box'
    },
    linkInputFocus: {
      borderColor: '#dc2626',
      outline: 'none'
    },
    linkInputLabel: {
      display: 'block',
      marginBottom: '8px',
      fontWeight: '600',
      color: '#374151',
      fontSize: '14px'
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
      backgroundColor: '#fef2f2',
      border: '1px solid #fecaca',
      borderRadius: '12px',
      padding: '16px',
      marginBottom: '20px',
      fontSize: '14px',
      color: '#dc2626'
    },
    linkInfo: {
      backgroundColor: '#f0f9ff',
      border: '1px solid #bae6fd',
      borderRadius: '12box',
      padding: '16px',
      marginBottom: '20px',
      fontSize: '14px',
      color: '#0369a1'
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
      backgroundColor: '#ea580c',
      color: 'white',
      boxShadow: '0 4px 15px rgba(234, 88, 12, 0.4)'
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
    emergencyCard: {
      backgroundColor: '#fef2f2',
      border: '2px solid #fecaca',
      borderRadius: '16px',
      padding: '24px',
      marginBottom: '20px'
    },
    noEmergencyCard: {
      backgroundColor: '#f0fdf4',
      border: '2px solid #bbf7d0',
      borderRadius: '16px',
      padding: '24px',
      marginBottom: '20px'
    },
    emergencyTitle: {
      fontSize: '20px',
      fontWeight: 'bold',
      color: '#dc2626',
      marginBottom: '16px',
      display: 'flex',
      alignItems: 'center',
      gap: '8px'
    },
    noEmergencyTitle: {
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
    detectionItem: {
      backgroundColor: 'white',
      border: '1px solid #e5e7eb',
      borderRadius: '12px',
      padding: '16px',
      marginBottom: '12px'
    },
    detectionTime: {
      fontWeight: 'bold',
      color: '#dc2626',
      fontSize: '16px'
    },
    detectionConfidence: {
      color: '#6b7280',
      fontSize: '14px'
    },
    detectionPath: {
      color: '#374151',
      fontSize: '12px',
      fontFamily: 'monospace',
      backgroundColor: '#f8fafc',
      padding: '8px',
      borderRadius: '6px',
      marginTop: '8px'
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

  const LinkIcon = () => (
    <svg width="20" height="20" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
    </svg>
  );

  const EmergencyIcon = () => (
    <svg width="24" height="24" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-1.964-1.333-2.732 0L3.35 16c-.77 1.333.192 3 1.732 3z" />
    </svg>
  );

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <h1 style={styles.title}>🚨 Emergency Vehicle Detector</h1>
        <p style={styles.subtitle}>
          Upload video or paste video link → AI automatically detects emergency vehicles → Generate priority alerts
        </p>
      </div>

      {/* Main Card */}
      <div style={styles.card}>
        {/* Input Method Selector */}
        <div style={styles.methodSelector}>
          <button
            style={{
              ...styles.methodButton,
              ...(inputMethod === 'upload' ? styles.activeMethodButton : {})
            }}
            onClick={() => switchInputMethod('upload')}
          >
            📁 Upload Video
          </button>
          <button
            style={{
              ...styles.methodButton,
              ...(inputMethod === 'link' ? styles.activeMethodButton : {})
            }}
            onClick={() => switchInputMethod('link')}
          >
            🔗 Paste Video Link
          </button>
        </div>

        {inputMethod === 'upload' ? (
          !videoFile ? (
            // Upload Section
            <>
              <div
                style={styles.dragDropArea}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
              >
                <VideoIcon />
                <div style={styles.uploadText}>Drag & drop traffic video here</div>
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

              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileInputChange}
                accept="video/*"
                style={{ display: 'none' }}
              />
            </>
          ) : (
            // Video Preview & Controls for Upload
            <>
              {/* Video Preview */}
              <div style={styles.videoContainer}>
                <video src={videoUrl} style={styles.video} controls />
              </div>

              {/* File Info */}
              <div style={styles.fileInfo}>
                <div style={{ fontWeight: '600', marginBottom: '4px' }}>
                  📁 {videoFile.name}
                </div>
                <div style={{ fontSize: '13px' }}>
                  Size: {(videoFile.size / (1024 * 1024)).toFixed(2)} MB • 
                  Type: {videoFile.type || 'video'}
                </div>
              </div>
            </>
          )
        ) : (
          // Link Input Section
          <div style={styles.linkInputContainer}>
            <label style={styles.linkInputLabel}>
              <LinkIcon style={{ display: 'inline', marginRight: '8px' }} />
              Paste Video URL
            </label>
            <input
              type="url"
              placeholder="https://example.com/video.mp4 or YouTube/Vimeo link"
              value={videoLink}
              onChange={handleLinkChange}
              style={styles.linkInput}
              onFocus={(e) => {
                e.target.style.borderColor = '#dc2626';
                e.target.style.outline = 'none';
              }}
              onBlur={(e) => {
                e.target.style.borderColor = '#e5e7eb';
              }}
            />
            {videoLink && (
              <div style={styles.linkInfo}>
                <div style={{ fontWeight: '600', marginBottom: '4px' }}>
                  🔗 Video Link Provided
                </div>
                <div style={{ fontSize: '13px', wordBreak: 'break-all' }}>
                  {videoLink}
                </div>
              </div>
            )}
            <div style={{ marginTop: '12px', fontSize: '12px', color: '#6b7280' }}>
              Supported: Direct video links (MP4, MOV, AVI, WebM), YouTube, Vimeo, Cloudinary, etc.
            </div>
          </div>
        )}

        {/* Common Elements for Both Methods */}
        {(videoFile || (inputMethod === 'link' && videoLink)) && (
          <>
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

            {/* Progress Bar (only for upload method) */}
            {inputMethod === 'upload' && uploading && uploadProgress > 0 && (
              <div style={styles.progressContainer}>
                <div style={styles.progressBar}>
                  <div style={{ ...styles.progressFill, width: `${uploadProgress}%` }} />
                </div>
                <div style={styles.progressText}>
                  Uploading: {uploadProgress}%
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div style={styles.buttonContainer}>
              {/* Step 1: Upload/Validate Button */}
              {!uploadComplete && (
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
                  ) : inputMethod === 'upload' ? (
                    <>
                      <UploadIcon />
                      Step 1: Upload Video
                    </>
                  ) : (
                    <>
                      <LinkIcon />
                      Step 1: Validate Link
                    </>
                  )}
                </button>
              )}

              {/* Step 2: Detect Button (enabled only after upload/validation) */}
              {uploadComplete && (
                <button
                  style={{
                    ...styles.button,
                    ...(detecting ? styles.disabledButton : styles.successButton)
                  }}
                  onClick={handleDetectEmergency}
                  disabled={detecting}
                >
                  {detecting ? (
                    <>
                      <div style={styles.spinner} />
                      Scanning for Emergency Vehicles...
                    </>
                  ) : (
                    <>
                      <SearchIcon />
                      Step 2: Detect Emergency Vehicles
                    </>
                  )}
                </button>
              )}

              {/* Reset Button */}
              <button
                style={{ ...styles.button, ...styles.secondaryButton }}
                onClick={resetAll}
                disabled={uploading || detecting}
              >
                <ResetIcon />
                Reset
              </button>
            </div>
          </>
        )}
      </div>

      {/* Results Section */}
      {detectionResult && (
        <div style={{ ...styles.card, ...styles.resultCard }}>
          <h3 style={styles.resultTitle}>
            <SuccessCheckIcon />
            Emergency Detection Results
          </h3>

          {detectionResult.contains_emergency_vehicle ? (
            <div style={styles.emergencyCard}>
              <h4 style={styles.emergencyTitle}>
                <EmergencyIcon />
                🚨 EMERGENCY VEHICLE DETECTED!
              </h4>
              <div style={styles.detailText}>
                <strong>Status:</strong> Emergency vehicle presence confirmed
              </div>
              <div style={styles.detailText}>
                <strong>Total Detections:</strong> {detectionResult.detections.length}
              </div>
              <div style={styles.detailText}>
                <strong>Alert Level:</strong> HIGH PRIORITY
              </div>
              <div style={styles.detailText}>
                <strong>Recommended Action:</strong> Clear traffic path immediately
              </div>
            </div>
          ) : (
            <div style={styles.noEmergencyCard}>
              <h4 style={styles.noEmergencyTitle}>
                <SuccessCheckIcon />
                No Emergency Vehicles Detected
              </h4>
              <div style={styles.detailText}>
                No emergency vehicles were detected in the video.
              </div>
              <div style={styles.detailText}>
                Traffic can proceed normally.
              </div>
            </div>
          )}

          {/* Detection Details */}
          {detectionResult.detections && detectionResult.detections.length > 0 && (
            <div>
              <h4 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '16px', color: '#374151' }}>
                Detection Timeline:
              </h4>
              {detectionResult.detections.map((detection, index) => (
                <div key={index} style={styles.detectionItem}>
                  <div style={styles.detectionTime}>
                    ⏱️ Timestamp: {detection.timestamp_sec.toFixed(2)} seconds
                  </div>
                  <div style={styles.detectionConfidence}>
                    🎯 Confidence: {(detection.confidence * 100).toFixed(1)}%
                  </div>
                  <div style={styles.detectionPath}>
                    📁 Frame: {detection.saved_frame_path}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Raw JSON Data */}
          <details style={{ marginTop: '20px' }}>
            <summary style={{ cursor: 'pointer', fontWeight: '600', padding: '10px 0' }}>
              View Raw Detection Data
            </summary>
            <pre style={{
              backgroundColor: '#f8fafc',
              padding: '16px',
              borderRadius: '8px',
              fontSize: '12px',
              overflow: 'auto',
              marginTop: '10px',
              maxHeight: '400px'
            }}>
              {JSON.stringify(detectionResult, null, 2)}
            </pre>
          </details>
        </div>
      )}

      {/* Instructions */}
      <div style={styles.instructions}>
        <p style={{ fontWeight: '600', marginBottom: '8px' }}>
          💡 How it works
        </p>
        <p>
          Choose upload or paste link → Validate video → AI scans for emergency vehicles → Get instant alerts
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

export default EmergencyResponse;