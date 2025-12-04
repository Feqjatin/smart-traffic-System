import React, { useState, useEffect, useMemo } from 'react';

const MemoManagement = () => {
  const [memos, setMemos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({
    status: '',
    location: '',
    violationType: ''
  });
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const [showViewModal, setShowViewModal] = useState(false);
  const [selectedMemo, setSelectedMemo] = useState(null);

  // Get admin session info
  const getAdminSession = () => {
    try {
      return JSON.parse(localStorage.getItem('user') || sessionStorage.getItem('adminSession') || '{}');
    } catch (error) {
      console.error('Error getting admin session:', error);
      return {};
    }
  };

  // Fetch memos from backend
  useEffect(() => {
    fetchMemos();
  }, []);

  const fetchMemos = async () => {
    try {
      setLoading(true);
      console.log('🔍 Fetching memos...');
      
      const response = await fetch('http://localhost:5000/api/memo', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        }
      });

      console.log('📡 Response status:', response.status);

      if (response.ok) {
        const data = await response.json();
        console.log('📦 Data received:', data);
        console.log('📋 Memos count:', data.memos?.length);
        
        if (data.memos && Array.isArray(data.memos)) {
          setMemos(data.memos);
          console.log('✅ Memos set successfully');
        } else {
          console.warn('⚠️ No memos array in response');
          setMemos([]);
        }
      } else {
        console.error('❌ Failed to fetch memos');
        setMemos([]);
      }
    } catch (error) {
      console.error('💥 Error fetching memos:', error);
      setMemos([]);
    } finally {
      setLoading(false);
    }
  };

  // Filter and search logic
  const filteredMemos = useMemo(() => {
    return memos.filter(memo => {
      const matchesSearch = searchTerm === '' || 
        memo.plate_text?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        memo.vehicle_ID?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        memo.location?.toLowerCase().includes(searchTerm.toLowerCase());

      const matchesStatus = filters.status === '' || 
        memo.status?.toLowerCase() === filters.status.toLowerCase();

      const matchesLocation = filters.location === '' || 
        memo.location?.toLowerCase().includes(filters.location.toLowerCase());

      const matchesViolationType = filters.violationType === '' || 
        memo.rule_Broken?.toLowerCase().includes(filters.violationType.toLowerCase()) ||
        memo.fullDetails?.violation_types?.some(type => 
          type.toLowerCase().includes(filters.violationType.toLowerCase())
        );

      return matchesSearch && matchesStatus && matchesLocation && matchesViolationType;
    });
  }, [memos, searchTerm, filters]);

  // Get unique values for filters
  const locations = [...new Set(memos.map(memo => memo.location).filter(Boolean))];
  const statuses = [...new Set(memos.map(memo => memo.status).filter(Boolean))];
  const violationTypes = [...new Set(
    memos.flatMap(memo => 
      memo.fullDetails?.violation_types || [memo.rule_Broken]
    ).filter(Boolean)
  )];

  const handleSearch = (e) => {
    setSearchTerm(e.target.value);
  };

  const handleFilterChange = (filterType, value) => {
    setFilters(prev => ({
      ...prev,
      [filterType]: value
    }));
  };

  const clearFilters = () => {
    setSearchTerm('');
    setFilters({
      status: '',
      location: '',
      violationType: ''
    });
  };

  const handleView = (memo) => {
    console.log('Viewing memo:', memo);
    setSelectedMemo(memo);
    setShowViewModal(true);
  };

  const handleDeleteClick = (id) => {
    setDeleteId(id);
    setShowDeleteModal(true);
  };

  const handleDeleteConfirm = async () => {
  try {
    console.log('Deleting memo:', deleteId);
    
    // Get admin session info for activity logging
    const adminSession = getAdminSession();
    console.log('Admin session:', adminSession); // Debug log
    
    // Find the memo being deleted to get its details for activity logging
    const memoToDelete = memos.find(memo => memo._id === deleteId);
    
    // Prepare performedBy data
    const performedBy = {
      corporation_id: adminSession.corporation_id,
      corporation_name: adminSession.corporation_name,
      employee_id: adminSession.employee?.employee_id,
      employee_name: adminSession.employee?.name,
      designation: adminSession.employee?.designation
    };
    
    console.log('Sending performedBy data:', performedBy); // Debug log

    const response = await fetch(`http://localhost:5000/api/memo/${deleteId}`, {
      method: 'DELETE',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        performedBy: performedBy
      })
    });

    if (response.ok) {
      setMemos(memos.filter(memo => memo._id !== deleteId));
      setShowDeleteModal(false);
      setDeleteId(null);
      
      // Show success message
      alert('Memo deleted successfully! Activity logged in recent activities.');
      
      console.log('✅ Memo deleted and activity logged:', {
        memoId: deleteId,
        plateNumber: memoToDelete?.plate_text,
        admin: adminSession.employee?.name
      });
    } else {
      console.error('Failed to delete memo');
      alert('Failed to delete memo. Please try again.');
    }
  } catch (error) {
    console.error('Error deleting memo:', error);
    alert('Error deleting memo. Please try again.');
  }
};

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      const date = new Date(dateString.$date || dateString);
      if (isNaN(date.getTime())) return 'Invalid Date';
      return date.toLocaleDateString('en-IN', { 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch (e) {
      return 'N/A';
    }
  };

  // Get violation types for display
  const getViolationTypes = (memo) => {
    if (memo.fullDetails?.violation_types?.length > 0) {
      return memo.fullDetails.violation_types.join(', ');
    }
    return memo.rule_Broken || 'N/A';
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
      marginBottom: '32px'
    },
    title: {
      fontSize: '36px',
      fontWeight: 'bold',
      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
      backgroundClip: 'text',
      WebkitBackgroundClip: 'text',
      WebkitTextFillColor: 'transparent',
      marginBottom: '8px'
    },
    subtitle: {
      fontSize: '16px',
      color: '#6b7280'
    },
    searchFilterSection: {
      backgroundColor: 'white',
      borderRadius: '16px',
      padding: '24px',
      marginBottom: '24px',
      boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
      border: '1px solid #e5e7eb'
    },
    searchContainer: {
      marginBottom: '24px',
      position: 'relative'
    },
    searchInput: {
      width: '100%',
      padding: '16px 20px 16px 50px',
      border: '2px solid #e5e7eb',
      borderRadius: '12px',
      fontSize: '16px',
      outline: 'none',
      transition: 'all 0.3s ease',
      backgroundColor: 'white'
    },
    searchIcon: {
      position: 'absolute',
      left: '16px',
      top: '50%',
      transform: 'translateY(-50%)',
      color: '#9ca3af',
      width: '20px',
      height: '20px'
    },
    filtersGrid: {
      display: 'grid',
      gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
      gap: '16px',
      marginBottom: '16px'
    },
    filterGroup: {
      display: 'flex',
      flexDirection: 'column'
    },
    filterLabel: {
      fontSize: '14px',
      fontWeight: '600',
      color: '#374151',
      marginBottom: '8px'
    },
    select: {
      padding: '12px 16px',
      border: '2px solid #e5e7eb',
      borderRadius: '10px',
      fontSize: '14px',
      outline: 'none',
      transition: 'all 0.3s ease',
      backgroundColor: 'white',
      cursor: 'pointer'
    },
    filterActions: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginTop: '16px'
    },
    clearButton: {
      padding: '12px 24px',
      color: '#6b7280',
      border: '2px solid #e5e7eb',
      borderRadius: '10px',
      backgroundColor: 'white',
      cursor: 'pointer',
      fontSize: '14px',
      fontWeight: '600',
      transition: 'all 0.3s ease'
    },
    resultsCount: {
      fontSize: '14px',
      color: '#6b7280',
      fontWeight: '600'
    },
    tableContainer: {
      backgroundColor: 'white',
      borderRadius: '16px',
      boxShadow: '0 4px 20px rgba(0, 0, 0, 0.08)',
      overflow: 'hidden',
      border: '1px solid #e5e7eb'
    },
    table: {
      width: '100%',
      borderCollapse: 'collapse'
    },
    tableHeader: {
      backgroundColor: '#f8fafc',
      borderBottom: '2px solid #e5e7eb'
    },
    tableHeaderCell: {
      padding: '16px 20px',
      textAlign: 'left',
      fontSize: '12px',
      fontWeight: '700',
      color: '#374151',
      textTransform: 'uppercase',
      letterSpacing: '0.05em'
    },
    tableRow: {
      borderBottom: '1px solid #e5e7eb',
      transition: 'background-color 0.3s ease'
    },
    tableCell: {
      padding: '16px 20px',
      fontSize: '14px',
      color: '#374151'
    },
    plateNumber: {
      fontWeight: '700',
      color: '#1f2937',
      fontSize: '16px',
      fontFamily: 'monospace',
      letterSpacing: '1px',
      padding: '8px 12px',
      backgroundColor: '#f8fafc',
      borderRadius: '8px',
      border: '1px solid #e5e7eb',
      display: 'inline-block'
    },
    violationTypes: {
      fontSize: '13px',
      color: '#6b7280',
      lineHeight: '1.4',
      maxWidth: '200px'
    },
    status: {
      display: 'inline-flex',
      alignItems: 'center',
      padding: '6px 12px',
      borderRadius: '20px',
      fontSize: '12px',
      fontWeight: '700',
      textTransform: 'capitalize'
    },
    statusPaid: {
      backgroundColor: '#dcfce7',
      color: '#166534',
      border: '1px solid #bbf7d0'
    },
    statusUnpaid: {
      backgroundColor: '#fef3c7',
      color: '#92400e',
      border: '1px solid #fde68a'
    },
    actionButtons: {
      display: 'flex',
      gap: '8px'
    },
    button: {
      padding: '8px 16px',
      borderRadius: '8px',
      border: 'none',
      cursor: 'pointer',
      fontSize: '13px',
      fontWeight: '600',
      transition: 'all 0.3s ease',
      display: 'flex',
      alignItems: 'center',
      gap: '6px'
    },
    viewButton: {
      backgroundColor: '#667eea',
      color: 'white'
    },
    deleteButton: {
      backgroundColor: '#ef4444',
      color: 'white'
    },
    modal: {
      position: 'fixed',
      top: '0',
      left: '0',
      right: '0',
      bottom: '0',
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: '1000',
      padding: '20px'
    },
    modalContent: {
      backgroundColor: 'white',
      borderRadius: '20px',
      padding: '32px',
      maxWidth: '600px',
      width: '100%',
      maxHeight: '90vh',
      overflow: 'auto',
      boxShadow: '0 20px 60px rgba(0, 0, 0, 0.3)'
    },
    modalHeader: {
      fontSize: '24px',
      fontWeight: 'bold',
      marginBottom: '20px',
      color: '#1f2937',
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center'
    },
    modalSection: {
      marginBottom: '20px'
    },
    modalLabel: {
      fontSize: '12px',
      fontWeight: '600',
      color: '#6b7280',
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
      marginBottom: '6px'
    },
    modalValue: {
      fontSize: '15px',
      color: '#1f2937',
      fontWeight: '500'
    },
    modalButtons: {
      display: 'flex',
      gap: '12px',
      marginTop: '24px'
    },
    evidenceImage: {
      width: '100%',
      borderRadius: '12px',
      marginTop: '12px',
      border: '2px solid #e5e7eb'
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
      fontSize: '16px'
    },
    loadingSpinner: {
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      height: '400px'
    },
    spinner: {
      width: '50px',
      height: '50px',
      border: '4px solid #e5e7eb',
      borderTop: '4px solid #667eea',
      borderRadius: '50%',
      animation: 'spin 1s linear infinite'
    }
  };

  // Icons
  const SearchIcon = () => (
    <svg style={styles.searchIcon} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
  );

  const EyeIcon = () => (
    <svg width="16" height="16" fill="currentColor" viewBox="0 0 20 20">
      <path d="M10 12a2 2 0 100-4 2 2 0 000 4z"/>
      <path fillRule="evenodd" d="M.458 10C1.732 5.943 5.522 3 10 3s8.268 2.943 9.542 7c-1.274 4.057-5.064 7-9.542 7S1.732 14.057.458 10zM14 10a4 4 0 11-8 0 4 4 0 018 0z" clipRule="evenodd"/>
    </svg>
  );

  const TrashIcon = () => (
    <svg width="16" height="16" fill="currentColor" viewBox="0 0 20 20">
      <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd"/>
    </svg>
  );

  const CloseIcon = () => (
    <svg width="24" height="24" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ cursor: 'pointer' }}>
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
  );

  if (loading) {
    return (
      <div style={styles.container}>
        <div style={styles.loadingSpinner}>
          <div style={styles.spinner}></div>
        </div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      {/* Header */}
      <div style={styles.header}>
        <h1 style={styles.title}>📋 Memo Management</h1>
        <p style={styles.subtitle}>
          Manage and track all traffic violation memos
        </p>
      </div>

      {/* Search and Filter Section */}
      <div style={styles.searchFilterSection}>
        {/* Search Bar */}
        <div style={styles.searchContainer}>
          <SearchIcon />
          <input
            type="text"
            placeholder="Search by plate number, vehicle ID, or location..."
            value={searchTerm}
            onChange={handleSearch}
            style={styles.searchInput}
          />
        </div>

        {/* Filters */}
        <div style={styles.filtersGrid}>
          {/* Status Filter */}
          <div style={styles.filterGroup}>
            <label style={styles.filterLabel}>Status</label>
            <select
              value={filters.status}
              onChange={(e) => handleFilterChange('status', e.target.value)}
              style={styles.select}
            >
              <option value="">All Statuses</option>
              {statuses.map(status => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>
          </div>

          {/* Location Filter */}
          <div style={styles.filterGroup}>
            <label style={styles.filterLabel}>Location</label>
            <select
              value={filters.location}
              onChange={(e) => handleFilterChange('location', e.target.value)}
              style={styles.select}
            >
              <option value="">All Locations</option>
              {locations.map(location => (
                <option key={location} value={location}>{location}</option>
              ))}
            </select>
          </div>

          {/* Violation Type Filter */}
          <div style={styles.filterGroup}>
            <label style={styles.filterLabel}>Violation Type</label>
            <select
              value={filters.violationType}
              onChange={(e) => handleFilterChange('violationType', e.target.value)}
              style={styles.select}
            >
              <option value="">All Types</option>
              {violationTypes.map(type => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Filter Actions */}
        <div style={styles.filterActions}>
          <button onClick={clearFilters} style={styles.clearButton}>
            Clear Filters
          </button>
          <div style={styles.resultsCount}>
            Showing {filteredMemos.length} of {memos.length} memos
          </div>
        </div>
      </div>

      {/* Memos Table */}
      <div style={styles.tableContainer}>
        {filteredMemos.length === 0 ? (
          <div style={styles.emptyState}>
            <div style={styles.emptyIcon}>📭</div>
            <h3 style={styles.emptyTitle}>No Memos Found</h3>
            <p style={styles.emptyDescription}>
              {searchTerm || Object.values(filters).some(f => f) 
                ? 'Try adjusting your search or filters to find what you\'re looking for.'
                : 'There are no memos in the system yet.'}
            </p>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={styles.table}>
              <thead style={styles.tableHeader}>
                <tr>
                  <th style={styles.tableHeaderCell}>Plate Number</th>
                  <th style={styles.tableHeaderCell}>Violation Types</th>
                  <th style={styles.tableHeaderCell}>Location</th>
                  <th style={styles.tableHeaderCell}>Status</th>
                  <th style={styles.tableHeaderCell}>Date</th>
                  <th style={styles.tableHeaderCell}>Fine Amount</th>
                  <th style={styles.tableHeaderCell}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredMemos.map((memo) => (
                  <tr 
                    key={memo._id} 
                    style={styles.tableRow}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = '#f8fafc';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = 'white';
                    }}
                  >
                    <td style={styles.tableCell}>
                      <div style={styles.plateNumber}>
                        {memo.plate_text || memo.vehicle_ID || 'N/A'}
                      </div>
                    </td>
                    <td style={styles.tableCell}>
                      <div style={styles.violationTypes}>
                        {getViolationTypes(memo)}
                      </div>
                    </td>
                    <td style={styles.tableCell}>
                      {memo.location || 'N/A'}
                    </td>
                    <td style={styles.tableCell}>
                      <span style={{
                        ...styles.status,
                        ...(memo.status === 'paid' ? styles.statusPaid : styles.statusUnpaid)
                      }}>
                        {memo.status || 'unpaid'}
                      </span>
                    </td>
                    <td style={styles.tableCell}>
                      {formatDate(memo.date)}
                    </td>
                    <td style={styles.tableCell}>
                      <strong>₹{memo.fine_Amount || 0}</strong>
                    </td>
                    <td style={styles.tableCell}>
                      <div style={styles.actionButtons}>
                        <button
                          onClick={() => handleView(memo)}
                          style={{...styles.button, ...styles.viewButton}}
                          onMouseEnter={(e) => {
                            e.target.style.transform = 'scale(1.05)';
                          }}
                          onMouseLeave={(e) => {
                            e.target.style.transform = 'scale(1)';
                          }}
                        >
                          <EyeIcon />
                          View
                        </button>
                        <button
                          onClick={() => handleDeleteClick(memo._id)}
                          style={{...styles.button, ...styles.deleteButton}}
                          onMouseEnter={(e) => {
                            e.target.style.transform = 'scale(1.05)';
                          }}
                          onMouseLeave={(e) => {
                            e.target.style.transform = 'scale(1)';
                          }}
                        >
                          <TrashIcon />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* View Modal */}
      {showViewModal && selectedMemo && (
        <div style={styles.modal} onClick={() => setShowViewModal(false)}>
          <div style={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <span>Memo Details</span>
              <div onClick={() => setShowViewModal(false)}>
                <CloseIcon />
              </div>
            </div>

            <div style={styles.modalSection}>
              <div style={styles.modalLabel}>Plate Number</div>
              <div style={styles.modalValue}>{selectedMemo.plate_text || 'N/A'}</div>
            </div>

            <div style={styles.modalSection}>
              <div style={styles.modalLabel}>Vehicle ID</div>
              <div style={styles.modalValue}>{selectedMemo.vehicle_ID || 'N/A'}</div>
            </div>

            <div style={styles.modalSection}>
              <div style={styles.modalLabel}>Location</div>
              <div style={styles.modalValue}>{selectedMemo.location || 'N/A'}</div>
            </div>

            <div style={styles.modalSection}>
              <div style={styles.modalLabel}>Violation Type</div>
              <div style={styles.modalValue}>
                {selectedMemo.fullDetails?.violation_types?.join(', ') || selectedMemo.rule_Broken || 'N/A'}
              </div>
            </div>

            <div style={styles.modalSection}>
              <div style={styles.modalLabel}>Violation Details</div>
              <div style={styles.modalValue}>
                {selectedMemo.fullDetails?.violation_details?.map((detail, idx) => (
                  <div key={idx}>
                    <strong>{detail.type}:</strong> {detail.description} (Charge: ₹{detail.charge})
                  </div>
                )) || 'N/A'}
              </div>
            </div>

            <div style={styles.modalSection}>
              <div style={styles.modalLabel}>Fine Amount</div>
              <div style={styles.modalValue}>
                Base: ₹{selectedMemo.fullDetails?.fine_amounts?.base_amount || 0}<br/>
                Discount: ₹{selectedMemo.fullDetails?.fine_amounts?.discount || 0}<br/>
                <strong>Final: ₹{selectedMemo.fullDetails?.fine_amounts?.final_amount || selectedMemo.fine_Amount || 0}</strong>
              </div>
            </div>

            <div style={styles.modalSection}>
              <div style={styles.modalLabel}>Status</div>
              <span style={{
                ...styles.status,
                ...(selectedMemo.status === 'paid' ? styles.statusPaid : styles.statusUnpaid)
              }}>
                {selectedMemo.status || 'unpaid'}
              </span>
            </div>

            <div style={styles.modalSection}>
              <div style={styles.modalLabel}>Date & Time</div>
              <div style={styles.modalValue}>{formatDate(selectedMemo.date)}</div>
            </div>

            {selectedMemo.comp_message && (
              <div style={styles.modalSection}>
                <div style={styles.modalLabel}>Complaint Message</div>
                <div style={styles.modalValue}>{selectedMemo.comp_message}</div>
              </div>
            )}

            {selectedMemo.evidenceImage && (
              <div style={styles.modalSection}>
                <div style={styles.modalLabel}>Evidence</div>
                <img 
                  src={selectedMemo.evidenceImage} 
                  alt="Evidence" 
                  style={styles.evidenceImage}
                  onError={(e) => {
                    e.target.style.display = 'none';
                  }}
                />
              </div>
            )}

            <div style={styles.modalButtons}>
              <button
                onClick={() => setShowViewModal(false)}
                style={{...styles.button, backgroundColor: '#6b7280', color: 'white', flex: 1}}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div style={styles.modal} onClick={() => setShowDeleteModal(false)}>
          <div style={{...styles.modalContent, maxWidth: '400px'}} onClick={(e) => e.stopPropagation()}>
            <div style={styles.modalHeader}>
              <span>Confirm Delete</span>
              <div onClick={() => setShowDeleteModal(false)}>
                <CloseIcon />
              </div>
            </div>

            <p style={{ fontSize: '16px', color: '#374151', marginBottom: '24px' }}>
              Are you sure you want to delete this memo? This action cannot be undone and will be logged in the activity history.
            </p>

            <div style={styles.modalButtons}>
              <button
                onClick={() => setShowDeleteModal(false)}
                style={{...styles.button, backgroundColor: '#6b7280', color: 'white', flex: 1}}
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteConfirm}
                style={{...styles.button, ...styles.deleteButton, flex: 1}}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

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

export default MemoManagement;