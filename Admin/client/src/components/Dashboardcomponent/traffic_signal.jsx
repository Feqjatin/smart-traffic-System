// import React, { useState } from "react";
// import axios from "axios";
// import { Upload, Link as LinkIcon } from "lucide-react";
// import { useNavigate } from "react-router-dom";

// const UploadVideo = () => {
//   const [videos, setVideos] = useState({ top: "", right: "", bottom: "", left: "" });
//   const [stopLineY, setStopLineY] = useState({ top: 800, right: 800, bottom: 800, left: 800 });
//   const [progress, setProgress] = useState({ top: 0, right: 0, bottom: 0, left: 0 });
//   const [modes, setModes] = useState({ top: "upload", right: "upload", bottom: "upload", left: "upload" });
//   const [loading, setLoading] = useState(false);
//   const [error, setError] = useState("");
//   const navigate = useNavigate();

//   const handleUpload = async (e, position) => {
//     const file = e.target.files[0];
//     if (!file) return;

//     const formData = new FormData();
//     formData.append("file", file);
//     formData.append("upload_preset", "traffic_videos");

//     try {
//       const res = await axios.post(
//         `https://api.cloudinary.com/v1_1/doloiinmw/video/upload`,
//         formData,
//         {
//           onUploadProgress: (progressEvent) => {
//             const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
//             setProgress((prev) => ({ ...prev, [position]: percent }));
//           },
//         }
//       );

//       setVideos((prev) => ({ ...prev, [position]: res.data.secure_url }));
//       setProgress((prev) => ({ ...prev, [position]: 100 }));
//     } catch (err) {
//       console.error("Upload error:", err);
//       setError("❌ Failed to upload video. Please try again.");
//       setProgress((prev) => ({ ...prev, [position]: 0 }));
//     }
//   };

//   const handleUrlChange = (e, position) => {
//     const url = e.target.value.trim();
//     setVideos((prev) => ({ ...prev, [position]: url }));
//     // Set progress to 100 for URL mode to indicate "complete"
//     setProgress((prev) => ({ ...prev, [position]: url ? 100 : 0 }));
//   };

//   const handleStopLineYChange = (e, position) => {
//     const value = parseInt(e.target.value) || 800;
//     setStopLineY((prev) => ({ ...prev, [position]: value }));
//   };

//   const handleModeChange = (position, newMode) => {
//     setModes((prev) => ({ ...prev, [position]: newMode }));
//     // Reset video and progress when switching modes
//     setVideos((prev) => ({ ...prev, [position]: "" }));
//     setProgress((prev) => ({ ...prev, [position]: 0 }));
//   };

//   const handleSubmit = async () => {
//     setError("");
//     setLoading(true);
//     try {
//       // Prepare payload in the required format
//       const payload = {
//         top: videos.top,
//         top_y: stopLineY.top,
//         right: videos.right,
//         right_y: stopLineY.right,
//         bottom: videos.bottom,
//         bottom_y: stopLineY.bottom,
//         left: videos.left,
//         left_y: stopLineY.left
//       };

//       console.log("Submitting payload:", payload);

//       const response = await axios.post("http://localhost:8000/process-traffic-data", payload, {
//         headers: { "Content-Type": "application/json" },
//       });

//       // ✅ Navigate to simulation page with backend result
//       navigate("/simulation", { state: { result: response.data } });
//     } catch (err) {
//       console.error("Backend error:", err);
//       setError("❌ Failed to process videos. Please try again.");
//     } finally {
//       setLoading(false);
//     }
//   };

//   const allUploaded = Object.values(videos).every((url) => url !== "");

//   return (
//     <div className="max-w-6xl mx-auto p-8 bg-white rounded-2xl shadow-lg my-20">
//       <h2 className="text-3xl font-bold text-center mb-8 text-indigo-700 flex items-center justify-center gap-2">
//         <span>🚦</span> Upload or Link Traffic Videos
//       </h2>

//       <p className="text-center text-gray-600 mb-6">
//         Provide videos from four directions along with stop line Y coordinates for each direction.
//       </p>

//       <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
//         {["top", "right", "bottom", "left"].map((pos) => (
//           <div
//             key={pos}
//             className="p-6 border rounded-xl shadow-md bg-gray-50 hover:bg-gray-100 transition-all duration-300"
//           >
//             <label className="block text-gray-800 font-semibold mb-3 text-lg">
//               {pos.toUpperCase()} Direction
//             </label>

//             {/* Stop Line Y Coordinate Input */}
//             <div className="mb-4">
//               <label className="block text-sm font-medium text-gray-700 mb-2">
//                 Stop Line Y Coordinate
//               </label>
//               <input
//                 type="number"
//                 min="0"
//                 max="2000"
//                 value={stopLineY[pos]}
//                 onChange={(e) => handleStopLineYChange(e, pos)}
//                 className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent"
//                 placeholder="Enter Y coordinate (e.g., 800)"
//               />
//               <p className="text-xs text-gray-500 mt-1">
//                 Vertical position of the stop line in pixels (typically between 400-1200)
//               </p>
//             </div>

//             {/* Mode toggle */}
//             <div className="flex mb-4">
//               <button
//                 onClick={() => handleModeChange(pos, "upload")}
//                 className={`flex-1 py-2 px-4 rounded-l-lg font-medium transition ${
//                   modes[pos] === "upload" ? "bg-indigo-600 text-white" : "bg-gray-200 text-gray-700"
//                 }`}
//               >
//                 Upload File
//               </button>
//               <button
//                 onClick={() => handleModeChange(pos, "url")}
//                 className={`flex-1 py-2 px-4 rounded-r-lg font-medium transition ${
//                   modes[pos] === "url" ? "bg-indigo-600 text-white" : "bg-gray-200 text-gray-700"
//                 }`}
//               >
//                 Paste Link
//               </button>
//             </div>

//             {modes[pos] === "upload" ? (
//               <>
//                 <input
//                   type="file"
//                   accept="video/*"
//                   id={`${pos}-upload`}
//                   className="hidden"
//                   onChange={(e) => handleUpload(e, pos)}
//                 />
//                 <label
//                   htmlFor={`${pos}-upload`}
//                   className="flex items-center justify-center gap-2 px-4 py-3 bg-indigo-600 text-white rounded-lg cursor-pointer hover:bg-indigo-700 transition w-full"
//                 >
//                   <Upload size={18} /> Choose Video File
//                 </label>

//                 {/* Progress bar */}
//                 {progress[pos] > 0 && progress[pos] < 100 && (
//                   <div className="mt-3">
//                     <div className="w-full bg-gray-200 rounded-full h-2.5">
//                       <div
//                         className="bg-indigo-600 h-2.5 rounded-full transition-all"
//                         style={{ width: `${progress[pos]}%` }}
//                       ></div>
//                     </div>
//                     <p className="text-xs text-gray-600 mt-1 text-center">
//                       Uploading: {progress[pos]}%
//                     </p>
//                   </div>
//                 )}
//               </>
//             ) : (
//               <div className="space-y-2">
//                 <div className="flex items-center gap-2">
//                   <LinkIcon size={18} className="text-indigo-600" />
//                   <input
//                     type="text"
//                     placeholder="Paste video URL here..."
//                     className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent"
//                     onChange={(e) => handleUrlChange(e, pos)}
//                     value={videos[pos]}
//                   />
//                 </div>
//                 <p className="text-xs text-gray-500">
//                   Supported: MP4, MOV, AVI, WebM, YouTube, Vimeo, Cloudinary links
//                 </p>
//               </div>
//             )}

//             {/* Uploaded/Linked success message */}
//             {videos[pos] && (
//               <div className="mt-3 p-3 bg-green-50 border border-green-200 rounded-lg">
//                 <p className="text-green-700 font-semibold flex items-center gap-2">
//                   <span className="text-green-500">✔</span>
//                   {modes[pos] === "upload" ? "Video Uploaded Successfully" : "Video Link Validated"}
//                 </p>
//                 {modes[pos] === "url" && (
//                   <p className="text-xs text-green-600 mt-1 truncate">
//                     {videos[pos]}
//                   </p>
//                 )}
//               </div>
//             )}
//           </div>
//         ))}
//       </div>

//       {/* Summary Section */}
//       <div className="mt-8 p-6 bg-blue-50 border border-blue-200 rounded-xl">
//         <h3 className="text-lg font-semibold text-blue-800 mb-3">Configuration Summary</h3>
//         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
//           {["top", "right", "bottom", "left"].map((pos) => (
//             <div key={pos} className="bg-white p-3 rounded-lg border">
//               <p className="font-medium text-gray-800 capitalize">{pos} Direction</p>
//               <p className="text-gray-600">Stop Line Y: <span className="font-semibold">{stopLineY[pos]}</span></p>
//               <p className="text-gray-600 truncate">
//                 Video: {videos[pos] ? "✅ Provided" : "❌ Missing"}
//               </p>
//             </div>
//           ))}
//         </div>
//       </div>

//       {/* Submit button */}
//       <div className="mt-8">
//         <button
//           onClick={handleSubmit}
//           disabled={!allUploaded || loading}
//           className={`w-full py-4 rounded-xl text-white font-semibold text-lg transition-all ${
//             allUploaded && !loading
//               ? "bg-indigo-600 hover:bg-indigo-700 shadow-lg hover:shadow-xl"
//               : "bg-gray-400 cursor-not-allowed"
//           }`}
//         >
//           {loading ? (
//             <div className="flex items-center justify-center gap-2">
//               <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
//               Processing Videos...
//             </div>
//           ) : allUploaded ? (
//             "🚀 Process All Videos"
//           ) : (
//             "Please provide all 4 videos first"
//           )}
//         </button>
        
//         {!allUploaded && (
//           <p className="text-center text-orange-600 font-medium mt-3">
//             ⚠️ Please provide video URLs for all 4 directions to proceed
//           </p>
//         )}
//       </div>

//       {/* Error message */}
//       {error && (
//         <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg">
//           <p className="text-red-600 font-medium text-center">{error}</p>
//         </div>
//       )}
//     </div>
//   );
// };

// export default UploadVideo;
import React, { useState, useEffect } from "react";
import axios from "axios";
import { Upload, Link as LinkIcon, Play, Square, RotateCcw } from "lucide-react";

const TrafficSignalPage = () => {
  // Upload states
  const [videos, setVideos] = useState({ top: "", right: "", bottom: "", left: "" });
  const [stopLineY, setStopLineY] = useState({ top: 800, right: 800, bottom: 800, left: 800 });
  const [progress, setProgress] = useState({ top: 0, right: 0, bottom: 0, left: 0 });
  const [modes, setModes] = useState({ top: "upload", right: "upload", bottom: "upload", left: "upload" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  
  // Simulation states
  const [result, setResult] = useState(null);
  const [currentSignal, setCurrentSignal] = useState('top');
  const [timer, setTimer] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [activeTab, setActiveTab] = useState('upload'); // 'upload' or 'simulation'

  // Upload handlers
  const handleUpload = async (e, position) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);
    formData.append("upload_preset", "traffic_videos");

    try {
      const res = await axios.post(
        `https://api.cloudinary.com/v1_1/doloiinmw/video/upload`,
        formData,
        {
          onUploadProgress: (progressEvent) => {
            const percent = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setProgress((prev) => ({ ...prev, [position]: percent }));
          },
        }
      );

      setVideos((prev) => ({ ...prev, [position]: res.data.secure_url }));
      setProgress((prev) => ({ ...prev, [position]: 100 }));
    } catch (err) {
      console.error("Upload error:", err);
      setError("❌ Failed to upload video. Please try again.");
      setProgress((prev) => ({ ...prev, [position]: 0 }));
    }
  };

  const handleUrlChange = (e, position) => {
    const url = e.target.value.trim();
    setVideos((prev) => ({ ...prev, [position]: url }));
    setProgress((prev) => ({ ...prev, [position]: url ? 100 : 0 }));
  };

  const handleStopLineYChange = (e, position) => {
    const value = parseInt(e.target.value) || 800;
    setStopLineY((prev) => ({ ...prev, [position]: value }));
  };

  const handleModeChange = (position, newMode) => {
    setModes((prev) => ({ ...prev, [position]: newMode }));
    setVideos((prev) => ({ ...prev, [position]: "" }));
    setProgress((prev) => ({ ...prev, [position]: 0 }));
  };

  const handleSubmit = async () => {
    setError("");
    setLoading(true);
    try {
      const payload = {
        top: videos.top,
        top_y: stopLineY.top,
        right: videos.right,
        right_y: stopLineY.right,
        bottom: videos.bottom,
        bottom_y: stopLineY.bottom,
        left: videos.left,
        left_y: stopLineY.left
      };

      console.log("Submitting payload:", payload);

      const response = await axios.post("http://localhost:8000/process-traffic-data", payload, {
        headers: { "Content-Type": "application/json" },
      });

      setResult(response.data);
      setActiveTab('simulation');
      setIsRunning(false);
      setTimer(0);
      setCurrentSignal('top');
      
    } catch (err) {
      console.error("Backend error:", err);
      setError("❌ Failed to process videos. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Simulation handlers
  useEffect(() => {
    let interval;
    if (isRunning && result) {
      interval = setInterval(() => {
        setTimer(prev => {
          if (prev >= result.signal_times[currentSignal] - 1) {
            const directions = ['top', 'right', 'bottom', 'left'];
            const currentIndex = directions.indexOf(currentSignal);
            const nextIndex = (currentIndex + 1) % 4;
            setCurrentSignal(directions[nextIndex]);
            return 0;
          }
          return prev + 1;
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isRunning, currentSignal, result]);

  const startSimulation = () => {
    setIsRunning(true);
    setTimer(0);
    setCurrentSignal('top');
  };

  const stopSimulation = () => {
    setIsRunning(false);
  };

  const resetSimulation = () => {
    setIsRunning(false);
    setTimer(0);
    setCurrentSignal('top');
  };

  const getCurrentSignalTime = () => {
    return result ? result.signal_times[currentSignal] : 0;
  };

  const getRemainingTime = () => {
    return getCurrentSignalTime() - timer;
  };

  const allUploaded = Object.values(videos).every((url) => url !== "");

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 py-8">
      <div className="max-w-7xl mx-auto px-4">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-4">
            🚦 Smart Traffic Signal System
          </h1>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Upload traffic videos from all directions to optimize signal timing and reduce waiting times
          </p>
        </div>

        {/* Tab Navigation */}
        <div className="flex justify-center mb-8">
          <div className="bg-white rounded-xl p-2 shadow-lg">
            <button
              onClick={() => setActiveTab('upload')}
              className={`px-6 py-3 rounded-lg font-semibold transition-all ${
                activeTab === 'upload'
                  ? 'bg-indigo-600 text-white shadow-md'
                  : 'text-gray-600 hover:text-indigo-600'
              }`}
            >
              📁 Upload Videos
            </button>
            <button
              onClick={() => setActiveTab('simulation')}
              disabled={!result}
              className={`px-6 py-3 rounded-lg font-semibold transition-all ml-2 ${
                activeTab === 'simulation'
                  ? 'bg-green-600 text-white shadow-md'
                  : !result
                  ? 'text-gray-400 cursor-not-allowed'
                  : 'text-gray-600 hover:text-green-600'
              }`}
            >
              🎮 View Simulation
            </button>
          </div>
        </div>

        {/* Upload Tab */}
        {activeTab === 'upload' && (
          <div className="bg-white rounded-2xl shadow-xl p-8 mb-8">
            <h2 className="text-2xl font-bold text-center mb-8 text-indigo-700">
              Upload Traffic Videos from All Directions
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
              {["top", "right", "bottom", "left"].map((pos) => (
                <div
                  key={pos}
                  className="p-6 border-2 border-gray-200 rounded-xl bg-white hover:shadow-md transition-all duration-300"
                >
                  <label className="block text-xl font-bold mb-4 text-gray-800">
                    🚗 {pos.toUpperCase()} Direction
                  </label>

                  {/* Stop Line Input */}
                  <div className="mb-4">
                    <label className="block text-sm font-semibold text-gray-700 mb-2">
                      Stop Line Y Coordinate
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="2000"
                      value={stopLineY[pos]}
                      onChange={(e) => handleStopLineYChange(e, pos)}
                      className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent"
                      placeholder="Enter Y coordinate (e.g., 800)"
                    />
                    <p className="text-xs text-gray-500 mt-2">
                      Vertical position of the stop line in pixels (typically 400-1200)
                    </p>
                  </div>

                  {/* Mode Toggle */}
                  <div className="flex mb-4 bg-gray-100 rounded-lg p-1">
                    <button
                      onClick={() => handleModeChange(pos, "upload")}
                      className={`flex-1 py-2 px-4 rounded-lg font-medium transition ${
                        modes[pos] === "upload" 
                          ? "bg-white text-indigo-600 shadow-sm" 
                          : "text-gray-600"
                      }`}
                    >
                      📤 Upload
                    </button>
                    <button
                      onClick={() => handleModeChange(pos, "url")}
                      className={`flex-1 py-2 px-4 rounded-lg font-medium transition ${
                        modes[pos] === "url" 
                          ? "bg-white text-indigo-600 shadow-sm" 
                          : "text-gray-600"
                      }`}
                    >
                      🔗 Paste Link
                    </button>
                  </div>

                  {/* Upload/URL Input */}
                  {modes[pos] === "upload" ? (
                    <>
                      <input
                        type="file"
                        accept="video/*"
                        id={`${pos}-upload`}
                        className="hidden"
                        onChange={(e) => handleUpload(e, pos)}
                      />
                      <label
                        htmlFor={`${pos}-upload`}
                        className="flex items-center justify-center gap-3 px-6 py-4 bg-indigo-600 text-white rounded-lg cursor-pointer hover:bg-indigo-700 transition w-full font-semibold"
                      >
                        <Upload size={20} /> Choose Video File
                      </label>

                      {progress[pos] > 0 && progress[pos] < 100 && (
                        <div className="mt-4">
                          <div className="w-full bg-gray-200 rounded-full h-3">
                            <div
                              className="bg-green-500 h-3 rounded-full transition-all"
                              style={{ width: `${progress[pos]}%` }}
                            ></div>
                          </div>
                          <p className="text-center text-sm text-gray-600 mt-2">
                            Uploading: {progress[pos]}%
                          </p>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center gap-3">
                        <LinkIcon size={20} className="text-indigo-600" />
                        <input
                          type="text"
                          placeholder="https://example.com/video.mp4"
                          className="flex-1 px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent"
                          onChange={(e) => handleUrlChange(e, pos)}
                          value={videos[pos]}
                        />
                      </div>
                      <p className="text-xs text-gray-500">
                        Supports: MP4, MOV, AVI, WebM, YouTube, Vimeo, Cloudinary
                      </p>
                    </div>
                  )}

                  {/* Status */}
                  {videos[pos] && (
                    <div className="mt-4 p-3 bg-green-50 border-2 border-green-200 rounded-lg">
                      <p className="text-green-700 font-semibold flex items-center gap-2">
                        <span className="text-green-500 text-lg">✅</span>
                        {modes[pos] === "upload" ? "Video Uploaded" : "Link Validated"}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Summary */}
            <div className="bg-blue-50 border-2 border-blue-200 rounded-xl p-6 mb-6">
              <h3 className="text-lg font-bold text-blue-800 mb-4">Configuration Summary</h3>
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {["top", "right", "bottom", "left"].map((pos) => (
                  <div key={pos} className="bg-white p-4 rounded-lg border text-center">
                    <p className="font-bold text-gray-800 capitalize mb-2">{pos}</p>
                    <p className="text-sm text-gray-600">Stop Line: {stopLineY[pos]}</p>
                    <p className={`text-sm font-semibold ${
                      videos[pos] ? 'text-green-600' : 'text-red-600'
                    }`}>
                      {videos[pos] ? "✅ Video Ready" : "❌ Missing Video"}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Submit Button */}
            <div className="text-center">
              <button
                onClick={handleSubmit}
                disabled={!allUploaded || loading}
                className={`px-12 py-4 rounded-xl text-white font-bold text-lg transition-all ${
                  allUploaded && !loading
                    ? "bg-indigo-600 hover:bg-indigo-700 shadow-lg hover:shadow-xl transform hover:scale-105"
                    : "bg-gray-400 cursor-not-allowed"
                }`}
              >
                {loading ? (
                  <div className="flex items-center justify-center gap-3">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white"></div>
                    Processing Videos...
                  </div>
                ) : allUploaded ? (
                  "🚀 Process All Videos & Generate Simulation"
                ) : (
                  "Please provide all 4 videos first"
                )}
              </button>
              
              {!allUploaded && (
                <p className="text-orange-600 font-medium mt-4">
                  ⚠️ Please provide video URLs for all 4 directions to proceed
                </p>
              )}
            </div>

            {error && (
              <div className="mt-6 p-4 bg-red-50 border-2 border-red-200 rounded-lg">
                <p className="text-red-600 font-medium text-center">{error}</p>
              </div>
            )}
          </div>
        )}

        {/* Simulation Tab */}
        {activeTab === 'simulation' && result && (
          <div className="bg-white rounded-2xl shadow-xl p-8">
            <h2 className="text-2xl font-bold text-center mb-8 text-green-700">
              🚦 Traffic Signal Simulation
            </h2>

            {/* Simulation Controls */}
            <div className="flex justify-center gap-4 mb-8">
              <button
                onClick={startSimulation}
                disabled={isRunning}
                className="flex items-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 font-semibold"
              >
                <Play size={20} /> Start Simulation
              </button>
              <button
                onClick={stopSimulation}
                disabled={!isRunning}
                className="flex items-center gap-2 px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:bg-gray-400 font-semibold"
              >
                <Square size={20} /> Stop
              </button>
              <button
                onClick={resetSimulation}
                className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold"
              >
                <RotateCcw size={20} /> Reset
              </button>
            </div>

            {/* Current Signal Status */}
            <div className="text-center mb-8 p-6 bg-gray-100 rounded-xl">
              <h3 className="text-xl font-bold mb-4">Current Signal Status</h3>
              <div className="flex justify-center items-center gap-8 mb-4">
                {['top', 'right', 'bottom', 'left'].map((direction) => (
                  <div key={direction} className="text-center">
                    <div className={`w-12 h-12 rounded-full mx-auto mb-2 border-4 ${
                      currentSignal === direction 
                        ? 'bg-green-500 border-green-600' 
                        : 'bg-red-500 border-red-600'
                    }`}></div>
                    <span className="font-bold text-lg">{direction.toUpperCase()}</span>
                  </div>
                ))}
              </div>
              
              {isRunning && (
                <div className="bg-white p-4 rounded-lg border-2 border-green-200">
                  <p className="text-lg font-semibold">
                    Current Signal: <span className="text-blue-600">{currentSignal.toUpperCase()}</span>
                  </p>
                  <p className="text-gray-600">
                    Time: {timer}s / {getCurrentSignalTime()}s • 
                    Remaining: {getRemainingTime()}s
                  </p>
                </div>
              )}
            </div>

            {/* Traffic Intersection Visualization */}
            <div className="mb-8 relative h-80 bg-gray-300 rounded-xl border-4 border-gray-800">
              {/* Top Road */}
              <div className="absolute top-4 left-1/2 transform -translate-x-1/2 w-36 h-32 bg-gray-400 rounded-lg border-2 border-gray-600">
                <div className={`w-8 h-8 rounded-full mx-auto mt-2 border-2 ${
                  currentSignal === 'top' ? 'bg-green-500 border-green-600' : 'bg-red-500 border-red-600'
                }`}></div>
                <div className="text-center mt-1 text-sm font-bold">TOP</div>
                <div className="text-center text-xs">
                  🚗 {result.vehicle_counts.top.cars} • 🏍️ {result.vehicle_counts.top.bikes}
                </div>
              </div>

              {/* Right Road */}
              <div className="absolute right-4 top-1/2 transform -translate-y-1/2 w-36 h-32 bg-gray-400 rounded-lg border-2 border-gray-600">
                <div className={`w-8 h-8 rounded-full mx-auto mt-2 border-2 ${
                  currentSignal === 'right' ? 'bg-green-500 border-green-600' : 'bg-red-500 border-red-600'
                }`}></div>
                <div className="text-center mt-1 text-sm font-bold">RIGHT</div>
                <div className="text-center text-xs">
                  🚗 {result.vehicle_counts.right.cars} • 🏍️ {result.vehicle_counts.right.bikes}
                </div>
              </div>

              {/* Bottom Road */}
              <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 w-36 h-32 bg-gray-400 rounded-lg border-2 border-gray-600">
                <div className={`w-8 h-8 rounded-full mx-auto mt-2 border-2 ${
                  currentSignal === 'bottom' ? 'bg-green-500 border-green-600' : 'bg-red-500 border-red-600'
                }`}></div>
                <div className="text-center mt-1 text-sm font-bold">BOTTOM</div>
                <div className="text-center text-xs">
                  🚗 {result.vehicle_counts.bottom.cars} • 🏍️ {result.vehicle_counts.bottom.bikes}
                </div>
              </div>

              {/* Left Road */}
              <div className="absolute left-4 top-1/2 transform -translate-y-1/2 w-36 h-32 bg-gray-400 rounded-lg border-2 border-gray-600">
                <div className={`w-8 h-8 rounded-full mx-auto mt-2 border-2 ${
                  currentSignal === 'left' ? 'bg-green-500 border-green-600' : 'bg-red-500 border-red-600'
                }`}></div>
                <div className="text-center mt-1 text-sm font-bold">LEFT</div>
                <div className="text-center text-xs">
                  🚗 {result.vehicle_counts.left.cars} • 🏍️ {result.vehicle_counts.left.bikes}
                </div>
              </div>
            </div>

            {/* Results Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Signal Times */}
              <div className="p-6 bg-blue-50 rounded-xl border-2 border-blue-200">
                <h3 className="text-xl font-bold mb-4 text-blue-800">🕒 Signal Times (Seconds)</h3>
                <div className="space-y-3">
                  {Object.entries(result.signal_times).map(([direction, time]) => (
                    <div key={direction} className="flex justify-between items-center bg-white p-3 rounded-lg">
                      <span className="font-semibold capitalize">{direction}:</span>
                      <span className="bg-blue-100 px-4 py-2 rounded-full font-bold">{time}s</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Waiting Times */}
              <div className="p-6 bg-orange-50 rounded-xl border-2 border-orange-200">
                <h3 className="text-xl font-bold mb-4 text-orange-800">⏱️ Total Waiting Times (Seconds)</h3>
                <div className="space-y-3">
                  {Object.entries(result.waiting_times).map(([direction, time]) => (
                    <div key={direction} className="flex justify-between items-center bg-white p-3 rounded-lg">
                      <span className="font-semibold capitalize">{direction}:</span>
                      <span className="bg-orange-100 px-4 py-2 rounded-full font-bold">{time}s</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Vehicle Counts */}
              <div className="p-6 bg-green-50 rounded-xl border-2 border-green-200">
                <h3 className="text-xl font-bold mb-4 text-green-800">🚗 Vehicle Counts</h3>
                <div className="grid grid-cols-2 gap-4">
                  {Object.entries(result.vehicle_counts).map(([direction, counts]) => (
                    <div key={direction} className="bg-white p-4 rounded-lg border">
                      <h4 className="font-bold capitalize mb-2 text-center">{direction}</h4>
                      <div className="space-y-1 text-sm">
                        <p>🚗 Cars: {counts.cars}</p>
                        <p>🏍️ Bikes: {counts.bikes}</p>
                        <p>🚌 Buses: {counts.buses}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Vehicle Widths */}
              <div className="p-6 bg-purple-50 rounded-xl border-2 border-purple-200">
                <h3 className="text-xl font-bold mb-4 text-purple-800">📏 Average Vehicle Widths (px)</h3>
                <div className="grid grid-cols-2 gap-4">
                  {Object.entries(result.vehicle_widths).map(([direction, widths]) => (
                    <div key={direction} className="bg-white p-4 rounded-lg border">
                      <h4 className="font-bold capitalize mb-2 text-center">{direction}</h4>
                      <div className="space-y-1 text-sm">
                        <p>🚗 Car: {widths.car_width.toFixed(1)}px</p>
                        <p>🏍️ Bike: {widths.bike_width.toFixed(1)}px</p>
                        <p>🛣️ Road: {widths.road_width}px</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* No Results Message */}
        {activeTab === 'simulation' && !result && (
          <div className="bg-white rounded-2xl shadow-xl p-12 text-center">
            <div className="text-6xl mb-4">🚦</div>
            <h3 className="text-2xl font-bold text-gray-700 mb-4">
              No Simulation Data Available
            </h3>
            <p className="text-gray-600 mb-6">
              Please upload and process videos from all four directions first to generate the simulation.
            </p>
            <button
              onClick={() => setActiveTab('upload')}
              className="px-8 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 font-semibold"
            >
              Go to Upload Page
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default TrafficSignalPage;