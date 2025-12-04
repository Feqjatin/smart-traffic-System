// AccidentDetails.js

import React, { useState, useEffect } from 'react';
import axios from 'axios';

// Placeholder for styles (you should ideally import them or use CSS modules)
const styles = {
    container: { 
        maxWidth: '1200px', 
        margin: '40px auto', 
        fontFamily: 'sans-serif', 
        padding: '20px' 
    },
    header: { 
        textAlign: 'center', 
        color: '#dc2626', 
        fontSize: '32px', 
        marginBottom: '30px', 
        borderBottom: '2px solid #ea580c', 
        paddingBottom: '15px',
        fontWeight: '600'
    },
    reportCard: { 
        backgroundColor: '#f9f9f9', 
        padding: '25px', 
        borderRadius: '12px', 
        marginBottom: '20px', 
        borderLeft: '5px solid #dc2626', 
        boxShadow: '0 4px 12px rgba(0,0,0,0.1)',
        transition: 'transform 0.2s ease, box-shadow 0.2s ease'
    },
    detail: { 
        marginBottom: '8px', 
        fontSize: '16px',
        lineHeight: '1.5'
    },
    detailLabel: {
        fontWeight: '600',
        color: '#333',
        marginRight: '8px'
    },
    image: { 
        width: '100%', 
        maxWidth: '350px', 
        height: 'auto', 
        borderRadius: '8px', 
        marginTop: '15px', 
        display: 'block',
        border: '2px solid #e5e5e5'
    },
    loading: { 
        textAlign: 'center', 
        fontSize: '18px', 
        color: '#333',
        padding: '40px'
    },
    error: { 
        color: '#dc2626', 
        textAlign: 'center', 
        padding: '25px', 
        border: '1px solid #fecaca', 
        backgroundColor: '#fef2f2', 
        borderRadius: '8px',
        fontSize: '16px'
    },
    confidence: (conf) => ({
        fontWeight: 'bold',
        color: conf > 0.75 ? '#16a34a' : conf > 0.6 ? '#d97706' : '#dc2626',
        fontSize: '15px',
        padding: '2px 8px',
        borderRadius: '12px',
        backgroundColor: conf > 0.75 ? '#dcfce7' : conf > 0.6 ? '#fef3c7' : '#fef2f2'
    }),
    emptyState: {
        textAlign: 'center',
        padding: '40px',
        color: '#666',
        fontSize: '18px',
        backgroundColor: '#f8fafc',
        borderRadius: '10px',
        border: '2px dashed #e2e8f0'
    },
    statsBar: {
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '25px',
        padding: '15px 20px',
        backgroundColor: '#f8fafc',
        borderRadius: '10px',
        border: '1px solid #e2e8f0'
    },
    statsItem: {
        textAlign: 'center',
        flex: 1
    },
    statsValue: {
        fontSize: '24px',
        fontWeight: '700',
        color: '#dc2626'
    },
    statsLabel: {
        fontSize: '14px',
        color: '#64748b',
        marginTop: '5px'
    },
    timeBadge: {
        backgroundColor: '#eff6ff',
        color: '#1e40af',
        padding: '4px 12px',
        borderRadius: '20px',
        fontSize: '14px',
        fontWeight: '500',
        display: 'inline-block',
        marginBottom: '10px'
    }
};

const AccidentDetails = () => {
    const [reports, setReports] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);

    // Function to fetch data from the new backend route
    const fetchAccidentReports = async () => {
        try {
            const response = await axios.get('http://localhost:5000/api/memo/reports'); // Assuming this is your new Express route
            
            if (response.data.success) {
                setReports(response.data.reports);
            } else {
                setError(response.data.message || 'An unknown error occurred.');
            }
        } catch (err) {
            console.error(err);
            setError('Failed to connect to the backend server or API endpoint.');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAccidentReports();
    }, []);

    // Helper to format time
    const formatTime = (timeString) => {
        if (!timeString) return 'N/A';
        const date = new Date(timeString);
        return date.toLocaleString();
    };

    // Calculate statistics
    const totalReports = reports.length;
    const highConfidence = reports.filter(report => report.confidence > 0.75).length;
    const recentReports = reports.filter(report => {
        const reportTime = new Date(report.timestamp?.$date || report.time);
        const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
        return reportTime > oneDayAgo;
    }).length;

    if (loading) {
        return <div style={{...styles.container, ...styles.loading}}>Loading accident reports...</div>;
    }

    if (error) {
        return <div style={{...styles.container, ...styles.error}}>Error: {error}</div>;
    }

    return (
        <div style={styles.container}>
            <h1 style={styles.header}>🚨 Historical Accident Reports</h1>
            
            {reports.length > 0 && (
                <div style={styles.statsBar}>
                    <div style={styles.statsItem}>
                        <div style={styles.statsValue}>{totalReports}</div>
                        <div style={styles.statsLabel}>Total Reports</div>
                    </div>
                    <div style={styles.statsItem}>
                        <div style={styles.statsValue}>{highConfidence}</div>
                        <div style={styles.statsLabel}>High Confidence</div>
                    </div>
                    <div style={styles.statsItem}>
                        <div style={styles.statsValue}>{recentReports}</div>
                        <div style={styles.statsLabel}>Last 24 Hours</div>
                    </div>
                </div>
            )}

            {reports.length === 0 ? (
                <div style={styles.emptyState}>
                    🎉 No accident reports found in the database. Great job!
                </div>
            ) : (
                reports.map((report) => (
                    <div 
                        key={report._id} 
                        style={styles.reportCard}
                        onMouseEnter={(e) => {
                            e.currentTarget.style.transform = 'translateY(-2px)';
                            e.currentTarget.style.boxShadow = '0 6px 16px rgba(0,0,0,0.12)';
                        }}
                        onMouseLeave={(e) => {
                            e.currentTarget.style.transform = 'translateY(0)';
                            e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.1)';
                        }}
                    >
                        <div style={styles.timeBadge}>
                            ⏰ {formatTime(report.timestamp?.$date || report.time)}
                        </div>
                        
                        <div style={styles.detail}>
                            <span style={styles.detailLabel}>📍 Location:</span>
                            {report.location || 'Unknown Location'}
                        </div>
                        
                        <div style={styles.detail}>
                            <span style={styles.detailLabel}>🎞️ Frame:</span>
                            {report.frame_number || 'N/A'}
                        </div>
                        
                        <div style={styles.detail}>
                            <span style={styles.detailLabel}>🎯 Confidence:</span>
                            <span style={styles.confidence(report.confidence)}>
                                {(report.confidence * 100).toFixed(2)}%
                            </span>
                        </div>
                        
                        {report.image_path && (
                            <div style={{marginTop: '15px'}}>
                                <img 
                                    src={report.image_path} 
                                    alt={`Accident detected at frame ${report.frame_number}`} 
                                    style={styles.image} 
                                    onError={(e) => {
                                        e.target.style.display = 'none';
                                    }}
                                />
                            </div>
                        )}
                    </div>
                ))
            )}
        </div>
    );
};

export default AccidentDetails;