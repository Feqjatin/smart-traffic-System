import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

const AdminDashboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [recentActivities, setRecentActivities] = useState([]);
  const [loading, setLoading] = useState(true);

  // Get user info from admin data
  const getUserInfo = () => {
    if (user?.employee) {
      return {
        name: user.employee.name || 'Admin User',
        designation: user.employee.designation || 'Administrator',
        department: user.employee.department || 'Administration',
        corporation: user.corporation_name || 'Urban Eye',
        role: user.employee.role || 'admin',
        employeeId: user.employee.employee_id || '',
        email: user.employee.email || '',
        corporationId: user.corporation_id || '',
        permissions: user.employee.permissions || []
      };
    }
    
    if (user) {
      return {
        name: user.name || user.username || 'User',
        designation: 'User',
        department: 'Public',
        corporation: user.corporation_name || 'Urban Eye',
        role: 'user',
        employeeId: '',
        email: user.email || '',
        corporationId: '',
        permissions: []
      };
    }
    
    return {
      name: 'Guest',
      designation: 'Guest',
      department: 'Public',
      corporation: 'Urban Eye',
      role: 'guest',
      employeeId: '',
      email: '',
      corporationId: '',
      permissions: []
    };
  };

  const userInfo = getUserInfo();

  // Fetch recent activities from backend
  useEffect(() => {
    const fetchRecentActivities = async () => {
      try {
        setLoading(true);
        
        if (!userInfo.corporationId) {
          console.log('No corporation ID available');
          setLoading(false);
          return;
        }

        const response = await fetch(`http://localhost:5000/api/admin/${userInfo.corporationId}/recent-activities`, {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          }
        });

        if (response.ok) {
          const data = await response.json();
          console.log('Fetched recent activities:', data);
          setRecentActivities(data.activities || []);
        } else {
          console.error('Failed to fetch activities:', response.status);
          setRecentActivities([]);
        }
      } catch (error) {
        console.error('Error fetching recent activities:', error);
        setRecentActivities([]);
      } finally {
        setLoading(false);
      }
    };

    fetchRecentActivities();
  }, [userInfo.corporationId]);

  // Format activity description based on action type
  const formatActivityDescription = (activity) => {
    const { action, target, details, performedBy } = activity;
    
    switch (action) {
      case 'login':
        return `${performedBy?.employee_name || 'User'} logged into the system`;
      
      case 'delete_memo':
        return `${performedBy?.employee_name || 'Admin'} deleted memo for plate ${details?.plate_number || 'unknown'}`;
      
      case 'create_user':
        return `${performedBy?.employee_name || 'Admin'} created user ${details?.employee_name || 'new user'}`;
      
      case 'update_settings':
        if (details?.action === 'marked_as_paid') {
          return `${performedBy?.employee_name || 'Admin'} marked memo as paid for plate ${details?.plate_number || 'unknown'}`;
        }
        return `${performedBy?.employee_name || 'Admin'} updated system settings`;
      
      case 'export_data':
        return `${performedBy?.employee_name || 'Admin'} exported ${details?.record_count || 0} records`;
      
      default:
        return `${performedBy?.employee_name || 'User'} performed ${action} on ${target}`;
    }
  };

  // Format timestamp
  const formatActivityTime = (timestamp) => {
    if (!timestamp) return 'Just now';
    
    const date = new Date(timestamp);
    const now = new Date();
    const diffInMinutes = Math.floor((now - date) / (1000 * 60));
    
    if (diffInMinutes < 1) return 'Just now';
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
    
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Helper function to get activity icon and background color based on action type
  const getActivityStyle = (action) => {
    const styles = {
      login: { icon: '🔐', bg: '#dbeafe', color: '#1e40af' },
      delete_memo: { icon: '🗑️', bg: '#fee2e2', color: '#dc2626' },
      create_user: { icon: '👥', bg: '#dcfce7', color: '#166534' },
      update_settings: { icon: '⚙️', bg: '#fef3c7', color: '#92400e' },
      export_data: { icon: '📤', bg: '#e9d5ff', color: '#7e22ce' },
      logout: { icon: '🚪', bg: '#f3f4f6', color: '#374151' },
      default: { icon: '📌', bg: '#e0e7ff', color: '#4f46e5' }
    };
    return styles[action] || styles.default;
  };

  // Internal CSS styles
  const styles = {
    container: {
      maxWidth: '1400px',
      margin: '80px auto 20px auto',
      padding: '20px',
      backgroundColor: '#f8fafc',
      minHeight: 'calc(100vh - 100px)',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
    },
    header: {
      marginBottom: '40px',
      textAlign: 'center'
    },
    title: {
      fontSize: '48px',
      fontWeight: 'bold',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      backgroundClip: 'text',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      marginBottom: '16px',
      letterSpacing: '-0.5px'
    },
    subtitle: {
      fontSize: '18px',
      color: '#6b7280',
      maxWidth: '700px',
      margin: '0 auto 24px',
      lineHeight: '1.6'
    },
    welcomeCard: {
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      borderRadius: '24px',
      padding: '32px',
      color: 'white',
      marginBottom: '40px',
      boxShadow: '0 20px 60px rgba(102, 126, 234, 0.3)'
    },
    welcomeContent: {
      flex: '1',
      minWidth: '250px'
    },
    welcomeTitle: {
      fontSize: '32px',
      fontWeight: 'bold',
      marginBottom: '8px'
    },
    welcomeSubtitle: {
      fontSize: '16px',
      opacity: '0.9',
      marginBottom: '12px'
    },
    userDetails: {
      display: 'flex',
      gap: '24px',
      flexWrap: 'wrap',
      marginTop: '16px'
    },
    userDetailItem: {
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      fontSize: '14px',
      opacity: '0.95'
    },
    sectionTitle: {
      fontSize: '24px',
      fontWeight: 'bold',
      color: '#1f2937',
      marginBottom: '24px',
      display: 'flex',
      alignItems: 'center',
      gap: '12px'
    },
    dashboardGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
      gap: '24px',
      marginBottom: '40px'
    },
    dashboardCard: {
      background: 'white',
      borderRadius: '20px',
      padding: '32px',
      cursor: 'pointer',
      transition: 'all 0.3s ease',
      boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
      border: '2px solid transparent',
      minHeight: '200px',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
      position: 'relative',
      overflow: 'hidden'
    },
    dashboardCardHover: {
      transform: 'translateY(-8px)',
      boxShadow: '0 20px 40px rgba(102, 126, 234, 0.2)',
      borderColor: '#667eea'
    },
    cardGradient: {
      position: 'absolute',
      top: '0',
      right: '0',
      width: '100px',
      height: '100px',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      opacity: '0.1',
      borderRadius: '0 20px 0 100%',
      transition: 'all 0.3s ease'
    },
    cardGradientHover: {
      width: '150px',
      height: '150px',
      opacity: '0.15'
    },
    cardContent: {
      position: 'relative',
      zIndex: '1'
    },
    cardIcon: {
      width: '64px',
      height: '64px',
      marginBottom: '20px',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      borderRadius: '16px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: '32px',
      boxShadow: '0 8px 16px rgba(102, 126, 234, 0.3)'
    },
    cardTitle: {
      fontSize: '22px',
      fontWeight: 'bold',
      color: '#1f2937',
      marginBottom: '12px'
    },
    cardDescription: {
      fontSize: '14px',
      color: '#6b7280',
      lineHeight: '1.6'
    },
    cardArrow: {
      marginTop: '16px',
      display: 'flex',
      alignItems: 'center',
      gap: '8px',
      fontSize: '14px',
      fontWeight: '600',
      color: '#667eea',
      opacity: '0',
      transform: 'translateX(-10px)',
      transition: 'all 0.3s ease'
    },
    cardArrowHover: {
      opacity: '1',
      transform: 'translateX(0)'
    },
    recentActivitySection: {
      background: 'white',
      borderRadius: '20px',
      padding: '32px',
      boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
      border: '1px solid #e5e7eb'
    },
    activityList: {
      display: 'flex',
      flexDirection: 'column',
      gap: '16px'
    },
    activityItem: {
      display: 'flex',
      alignItems: 'center',
      gap: '16px',
      padding: '16px',
      background: '#f8fafc',
      borderRadius: '12px',
      border: '1px solid #e5e7eb',
      transition: 'all 0.3s ease'
    },
    activityItemHover: {
      background: '#f0f4ff',
      borderColor: '#667eea',
      transform: 'translateX(4px)'
    },
    activityIcon: {
      width: '40px',
      height: '40px',
      borderRadius: '10px',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: '18px',
      flexShrink: '0'
    },
    activityContent: {
      flex: '1'
    },
    activityTitle: {
      fontSize: '14px',
      fontWeight: '600',
      color: '#1f2937',
      marginBottom: '4px'
    },
    activityTime: {
      fontSize: '12px',
      color: '#9ca3af'
    },
    activityDetails: {
      fontSize: '12px',
      color: '#6b7280',
      marginTop: '2px'
    },
    emptyState: {
      textAlign: 'center',
      padding: '60px 24px'
    },
    emptyIcon: {
      fontSize: '64px',
      marginBottom: '16px',
      opacity: '0.3'
    },
    emptyTitle: {
      fontSize: '20px',
      fontWeight: '600',
      color: '#374151',
      marginBottom: '12px'
    },
    emptyDescription: {
      color: '#6b7280',
      fontSize: '16px',
      maxWidth: '400px',
      margin: '0 auto'
    },
    loadingSpinner: {
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      padding: '60px 24px'
    },
    spinner: {
      width: '40px',
      height: '40px',
      border: '4px solid #e5e7eb',
      borderTop: '4px solid #667eea',
      borderRadius: '50%',
      animation: 'spin 1s linear infinite'
    }
  };

  // Dashboard cards data
  const dashboardCards = [
    {
      id: 1,
      title: 'Traffic Signal Automator',
      description: 'Manage and automate traffic signal timings and patterns for optimal flow',
      icon: '🚦',
      route: '/traffic-signal'
    },
    {
      id: 2,
      title: 'Memo Management',
      description: 'View, create and manage all traffic violation memos efficiently',
      icon: '📋',
      route: '/memomanag'
    },
    {
      id: 3,
      title: 'Accident Detection',
      description: 'Track, analyze and manage accident data',
      icon: '🚗',
      route: '/accident-reports'
    },
    {
      id: 4,
      title: 'Helmet Violation',
      description: 'Real_time Helmet Violation Detection model',
      icon: '🚨',
      route: '/helmet'
    },
    {
      id: 5,
      title: 'Accident Reports',
      description: 'Real-time vehicle accident Reports',
      icon: '🚗',
      route: '/acc-report'
    },
    {
      id: 6,
      title: 'Red Light Violation',
      description: 'Real time system which detects the red light violation',
      icon: '🚦',
      route: '/red'
    },{
      id: 7,
      title: 'Emergency Vehicle Detection',
      description: 'Real time Emergency Vehicle Detection system',
      icon: '📋',
      route: '/emergency'
    },
  ];

  const handleCardClick = (route) => {
    navigate(route);
  };

  // Icons as React components
  const ArrowRightIcon = () => (
    <svg width="16" height="16" fill="currentColor" viewBox="0 0 20 20">
      <path fillRule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clipRule="evenodd"/>
    </svg>
  );

  const UserIcon = () => (
    <svg width="18" height="18" fill="currentColor" viewBox="0 0 20 20">
      <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd"/>
    </svg>
  );

  const BadgeIcon = () => (
    <svg width="18" height="18" fill="currentColor" viewBox="0 0 20 20">
      <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 010-3.976 3.066 3.066 0 00.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd"/>
    </svg>
  );

  const BuildingIcon = () => (
    <svg width="18" height="18" fill="currentColor" viewBox="0 0 20 20">
      <path fillRule="evenodd" d="M4 4a2 2 0 012-2h8a2 2 0 012 2v12a1 1 0 110 2h-3a1 1 0 01-1-1v-2a1 1 0 00-1-1H9a1 1 0 00-1 1v2a1 1 0 01-1 1H4a1 1 0 110-2V4zm3 1h2v2H7V5zm2 4H7v2h2V9zm2-4h2v2h-2V5zm2 4h-2v2h2V9z" clipRule="evenodd"/>
    </svg>
  );

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <h1 style={styles.title}>Urban Eye Dashboard</h1>
        <p style={styles.subtitle}>
          Comprehensive traffic management and monitoring system for efficient urban traffic control
        </p>
      </div>

      {/* Welcome Card */}
      <div style={styles.welcomeCard}>
        <div style={styles.welcomeContent}>
          <h2 style={styles.welcomeTitle}>Welcome back, {userInfo.name}! 👋</h2>
          <p style={styles.welcomeSubtitle}>
            {userInfo.corporation} • {userInfo.department}
          </p>
          <div style={styles.userDetails}>
            <div style={styles.userDetailItem}>
              <UserIcon />
              <span>{userInfo.designation}</span>
            </div>
            <div style={styles.userDetailItem}>
              <BadgeIcon />
              <span>{userInfo.role === 'super_admin' ? 'Super Admin' : 'Administrator'}</span>
            </div>
            <div style={styles.userDetailItem}>
              <BuildingIcon />
              <span>{userInfo.department} Department</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Dashboard Cards */}
      <h3 style={styles.sectionTitle}>
        🎯 Quick Access
      </h3>
      <div style={styles.dashboardGrid}>
        {dashboardCards.map((card) => (
          <div
            key={card.id}
            style={styles.dashboardCard}
            onClick={() => handleCardClick(card.route)}
            onMouseEnter={(e) => {
              const cardElement = e.currentTarget;
              cardElement.style.transform = styles.dashboardCardHover.transform;
              cardElement.style.boxShadow = styles.dashboardCardHover.boxShadow;
              cardElement.style.borderColor = styles.dashboardCardHover.borderColor;
              
              const gradient = cardElement.querySelector('.card-gradient');
              if (gradient) {
                gradient.style.width = styles.cardGradientHover.width;
                gradient.style.height = styles.cardGradientHover.height;
                gradient.style.opacity = styles.cardGradientHover.opacity;
              }
              
              const arrow = cardElement.querySelector('.card-arrow');
              if (arrow) {
                arrow.style.opacity = styles.cardArrowHover.opacity;
                arrow.style.transform = styles.cardArrowHover.transform;
              }
            }}
            onMouseLeave={(e) => {
              const cardElement = e.currentTarget;
              cardElement.style.transform = 'none';
              cardElement.style.boxShadow = styles.dashboardCard.boxShadow;
              cardElement.style.borderColor = 'transparent';
              
              const gradient = cardElement.querySelector('.card-gradient');
              if (gradient) {
                gradient.style.width = styles.cardGradient.width;
                gradient.style.height = styles.cardGradient.height;
                gradient.style.opacity = styles.cardGradient.opacity;
              }
              
              const arrow = cardElement.querySelector('.card-arrow');
              if (arrow) {
                arrow.style.opacity = styles.cardArrow.opacity;
                arrow.style.transform = styles.cardArrow.transform;
              }
            }}
          >
            <div className="card-gradient" style={styles.cardGradient}></div>
            <div style={styles.cardContent}>
              <div style={styles.cardIcon}>{card.icon}</div>
              <h3 style={styles.cardTitle}>{card.title}</h3>
              <p style={styles.cardDescription}>{card.description}</p>
              <div className="card-arrow" style={styles.cardArrow}>
                <span>Open</span>
                <ArrowRightIcon />
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Recent Activity Section */}
      <div style={styles.recentActivitySection}>
        <h3 style={styles.sectionTitle}>
          📌 Recent Activity
        </h3>
        
        {loading ? (
          <div style={styles.loadingSpinner}>
            <div style={styles.spinner}></div>
          </div>
        ) : recentActivities.length > 0 ? (
          <div style={styles.activityList}>
            {recentActivities.slice(0, 10).map((activity, index) => {
              const activityStyle = getActivityStyle(activity.action);
              return (
                <div 
                  key={activity.activity_id || index} 
                  style={styles.activityItem}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = styles.activityItemHover.background;
                    e.currentTarget.style.borderColor = styles.activityItemHover.borderColor;
                    e.currentTarget.style.transform = styles.activityItemHover.transform;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = styles.activityItem.background;
                    e.currentTarget.style.borderColor = styles.activityItem.border.split(' ')[1];
                    e.currentTarget.style.transform = 'none';
                  }}
                >
                  <div style={{ ...styles.activityIcon, background: activityStyle.bg }}>
                    {activityStyle.icon}
                  </div>
                  <div style={styles.activityContent}>
                    <div style={styles.activityTitle}>
                      {formatActivityDescription(activity)}
                    </div>
                    <div style={styles.activityTime}>
                      {formatActivityTime(activity.timestamp)}
                    </div>
                    {activity.details && (
                      <div style={styles.activityDetails}>
                        {activity.details.plate_number && `Plate: ${activity.details.plate_number}`}
                        {activity.details.fine_amount && ` • Fine: ₹${activity.details.fine_amount}`}
                        {activity.details.record_count && ` • Records: ${activity.details.record_count}`}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>📭</div>
            <h3 style={styles.emptyTitle}>No Recent Activity</h3>
            <p style={styles.emptyDescription}>
              There are no recent activities to display. Activities will appear here as they occur.
            </p>
          </div>
        )}
      </div>

      {/* Add CSS animation for spinner */}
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

export default AdminDashboard;