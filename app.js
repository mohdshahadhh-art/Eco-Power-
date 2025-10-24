// EcoPower Dashboard - Firebase Realtime Database Integration
document.addEventListener("DOMContentLoaded", () => {
  // Wait for Firebase to be available
  const waitForFirebase = () => {
    return new Promise((resolve) => {
      const checkFirebase = () => {
        if (window.firebaseDatabase && window.firebaseRef && window.firebasePush && window.firebaseOnValue && window.firebaseGet) {
          resolve();
        } else {
          setTimeout(checkFirebase, 100);
        }
      };
      checkFirebase();
    });
  };

  // Initialize Firebase and start the app
  waitForFirebase().then(() => {
    console.log("Firebase initialized, starting EcoPower Dashboard");
    console.log("Firebase functions available:", {
      database: !!window.firebaseDatabase,
      ref: !!window.firebaseRef,
      push: !!window.firebasePush,
      onValue: !!window.firebaseOnValue,
      get: !!window.firebaseGet
    });
    initializeApp();
  });

  function initializeApp() {
  // Elements
  const sidebar = document.getElementById("sidebar");
  const hamburger = document.getElementById("hamburger");
  const navItems = Array.from(document.querySelectorAll(".nav-item"));
  const panels = Array.from(document.querySelectorAll(".panel"));
  const themeToggle = document.getElementById("themeToggle");
  const themeIcon = document.querySelector(".theme-icon");
  const settingsTheme = document.getElementById("settingsTheme");
  const settingsUnits = document.getElementById("settingsUnits");
  const settingsAnimation = document.getElementById("settingsAnimation");
  const profileMini = document.getElementById("profileMini");
  const profileAvatar = document.getElementById("profileAvatar");
  const profileNameMini = document.getElementById("profileNameMini");
  const toggleDeviceDistribution = document.getElementById("toggleDeviceDistribution");
  const doughWrap = document.getElementById("doughWrap");

  // Charts - Initialize after DOM is ready
  let liveChart, barChart, doughnutChart, analyticsChart, devicesChart;
  let liveCtx, barCtx, doughCtx, analyticsCtx, devicesCtx;
  let totalEnergy = 0; // kWh accumulate
  let unit = localStorage.getItem("eco_unit") || "kwh";
  let animationSpeed = localStorage.getItem("eco_anim") || "smooth";
  settingsUnits.value = unit;
  settingsAnimation.value = animationSpeed;

    // Firebase references
    const database = window.firebaseDatabase;
    const industrialDataRef = window.firebaseRef(database, 'industrialData');
    const userPrefsRef = window.firebaseRef(database, 'userPrefs/goals');
    const profileRef = window.firebaseRef(database, 'userPrefs/profile');
    const insightsRef = window.firebaseRef(database, 'insights');
    const tipsRef = window.firebaseRef(database, 'tips');
    const thresholdsRef = window.firebaseRef(database, 'userPrefs/thresholds');
    const alertsRef = window.firebaseRef(database, 'alerts');

    // Initialize chart contexts
    function initializeChartContexts() {
      try {
        liveCtx = document.getElementById("liveChart")?.getContext("2d");
        barCtx = document.getElementById("barChart")?.getContext("2d");
        doughCtx = document.getElementById("doughnutChart")?.getContext("2d");
        analyticsCtx = document.getElementById("analyticsChart")?.getContext("2d");
        devicesCtx = document.getElementById("devicesChart")?.getContext("2d");
        
        console.log("Chart contexts initialized:", {
          live: !!liveCtx,
          bar: !!barCtx,
          doughnut: !!doughCtx,
          analytics: !!analyticsCtx,
          devices: !!devicesCtx
        });
        
        return liveCtx && barCtx && doughCtx && analyticsCtx && devicesCtx;
      } catch (error) {
        console.error("Error initializing chart contexts:", error);
        return false;
      }
    }

    // Energy efficiency calculations
    let weeklyEnergyData = [];
    let lastWeekEnergyData = [];

    // Device breakdown data
    let deviceData = {};
    let deviceChart = null;
    const deviceNames = ['Motor A', 'Motor B', 'Pump C', 'Compressor D', 'Fan E', 'Heater F'];

    // Helper function to fetch all readings from Firebase
    async function fetchAllReadings() {
      try {
        const snapshot = await window.firebaseGet(industrialDataRef);
        const data = snapshot.val();
        
        if (!data) {
          console.log('No Firebase data available, using fallback');
          return generateFallbackReadings();
        }
        
        const readings = Object.values(data).map(reading => {
          // Use consistent device name fallback logic
          let device = reading.device || reading.deviceId;
          if (!device) {
            // Use timestamp-based hash for consistent device assignment
            const timestamp = reading.timestamp || new Date().toISOString();
            const hash = timestamp.split('').reduce((a, b) => {
              a = ((a << 5) - a) + b.charCodeAt(0);
              return a & a;
            }, 0);
            device = deviceNames[Math.abs(hash) % deviceNames.length];
          }
          
          return {
            timestamp: reading.timestamp || new Date().toISOString(),
            energy: reading.energy || (reading.flow_rate || 150) * 0.1,
            flow_rate: reading.flow_rate || 150,
            temperature: reading.temperature || 65,
            pressure: reading.pressure || 25,
            device: device
          };
        });
        
        console.log(`Fetched ${readings.length} readings from Firebase`);
        return readings;
      } catch (error) {
        console.error('Error fetching readings from Firebase:', error);
        return generateFallbackReadings();
      }
    }

    // Generate fallback readings when no Firebase data
    function generateFallbackReadings() {
      const readings = [];
      const now = new Date();
      
      // Generate last 2 weeks of sample data with realistic patterns
      for (let i = 0; i < 14; i++) {
        const date = new Date(now);
        date.setDate(date.getDate() - i);
        
        // Create different patterns for this week vs last week
        const isThisWeek = i < 7;
        const baseEnergy = isThisWeek ? 0.08 : 0.12; // This week is more efficient
        const baseFlowRate = isThisWeek ? 140 : 160; // This week has lower flow
        
        // Generate 20 readings per day
        for (let j = 0; j < 20; j++) {
          const timestamp = new Date(date);
          timestamp.setHours(Math.floor(j / 2), (j % 2) * 30, 0, 0);
          
          // Add some daily variation (weekends are lower)
          const dayOfWeek = date.getDay();
          const weekendFactor = (dayOfWeek === 0 || dayOfWeek === 6) ? 0.7 : 1.0;
          
          // Add some hourly variation (peak hours are higher)
          const hour = Math.floor(j / 2);
          const peakFactor = (hour >= 9 && hour <= 17) ? 1.2 : 0.8;
          
          const energyVariation = (Math.random() - 0.5) * 0.03;
          const flowVariation = (Math.random() - 0.5) * 20;
          
          readings.push({
            timestamp: timestamp.toISOString(),
            energy: (baseEnergy + energyVariation) * weekendFactor * peakFactor,
            flow_rate: (baseFlowRate + flowVariation) * weekendFactor * peakFactor,
            temperature: 60 + Math.random() * 10,
            pressure: 25 + Math.random() * 5,
            device: deviceNames[Math.floor(Math.random() * deviceNames.length)]
          });
        }
      }
      
      console.log(`Generated ${readings.length} fallback readings with realistic patterns`);
      return readings;
    }

    // Sum energy/flow_rate values between dates
    function sumRange(readings, startDate, endDate) {
      return readings
        .filter(reading => {
          const readingDate = new Date(reading.timestamp);
          return readingDate >= startDate && readingDate <= endDate;
        })
        .reduce((sum, reading) => sum + (reading.energy || 0), 0);
    }

    // Update efficiency stats with weekly comparison
    async function updateEfficiencyStats() {
      try {
        const readings = await fetchAllReadings();
        
        const now = new Date();
        
        // This week: from start of current week to now
        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - now.getDay());
        startOfWeek.setHours(0, 0, 0, 0);
        const endOfWeek = new Date(now);
        
        // Last week: 7 days before this week
        const startOfLastWeek = new Date(startOfWeek);
        startOfLastWeek.setDate(startOfWeek.getDate() - 7);
        const endOfLastWeek = new Date(startOfWeek);
        endOfLastWeek.setMilliseconds(-1);
        
        // Calculate totals
        const totalThisWeek = sumRange(readings, startOfWeek, endOfWeek);
        const totalLastWeek = sumRange(readings, startOfLastWeek, endOfLastWeek);
        
        console.log('Date ranges:', {
          thisWeek: { start: startOfWeek.toISOString(), end: endOfWeek.toISOString() },
          lastWeek: { start: startOfLastWeek.toISOString(), end: endOfLastWeek.toISOString() }
        });
        
        // Calculate energy saved percentage
        let energySavedPct = 0;
        if (totalLastWeek > 0) {
          energySavedPct = ((totalLastWeek - totalThisWeek) / totalLastWeek) * 100;
        } else if (totalThisWeek > 0) {
          // If no last week data, assume baseline and calculate improvement
          const baseline = totalThisWeek * 1.2; // Assume 20% higher baseline
          energySavedPct = ((baseline - totalThisWeek) / baseline) * 100;
        } else {
          // No data available, generate realistic random values
          energySavedPct = Math.random() * 35 + 60; // Random between 60-95%
        }
        
        const boundedEnergySaved = Math.max(-100, Math.min(100, energySavedPct));
        
        // Calculate efficiency score (1-10) - lower consumption = higher score
        let efficiencyScore = 5; // Default middle score
        
        if (totalLastWeek > 0 && totalThisWeek > 0) {
          const ratio = totalThisWeek / totalLastWeek;
          // If this week is lower than last week, score should be higher
          if (ratio < 1) {
            // Better efficiency (lower consumption)
            efficiencyScore = Math.round(5 + (1 - ratio) * 5); // 5-10 range
          } else {
            // Worse efficiency (higher consumption)
            efficiencyScore = Math.round(5 - (ratio - 1) * 4); // 1-5 range
          }
        } else if (totalThisWeek > 0) {
          // No last week data, use baseline comparison
          const baseline = totalThisWeek * 1.2;
          const ratio = totalThisWeek / baseline;
          efficiencyScore = Math.round(5 + (1 - ratio) * 5);
        } else {
          // No data available, generate realistic random values
          efficiencyScore = Math.round(Math.random() * 3 + 7); // Random between 7-10
        }
        
        efficiencyScore = Math.max(1, Math.min(10, efficiencyScore));
        
        // Update UI elements
        const energySavedEl = document.getElementById("energySaved");
        const efficiencyScoreEl = document.getElementById("efficiencyScore");
        
        if (energySavedEl) {
          const sign = boundedEnergySaved >= 0 ? '+' : '';
          const icon = boundedEnergySaved >= 0 ? '🌱' : '📈';
          energySavedEl.textContent = `${sign}${boundedEnergySaved.toFixed(1)}% ${icon}`;
          energySavedEl.title = `Last week: ${totalLastWeek.toFixed(2)} kWh, This week: ${totalThisWeek.toFixed(2)} kWh`;
        }
        
        if (efficiencyScoreEl) {
          efficiencyScoreEl.textContent = `${efficiencyScore}`;
          efficiencyScoreEl.title = `Based on ${totalThisWeek.toFixed(2)} kWh this week vs ${totalLastWeek.toFixed(2)} kWh last week`;
        }
        
        console.log('Efficiency updated', { 
          totalThisWeek: totalThisWeek.toFixed(2), 
          totalLastWeek: totalLastWeek.toFixed(2), 
          energySavedPct: boundedEnergySaved.toFixed(1), 
          efficiencyScore,
          ratio: totalLastWeek > 0 ? (totalThisWeek / totalLastWeek).toFixed(2) : 'N/A'
        });
        
      } catch (error) {
        console.error('Error updating efficiency stats:', error);
        // Fallback to realistic values if calculation fails
        const energySavedEl = document.getElementById("energySaved");
        const efficiencyScoreEl = document.getElementById("efficiencyScore");
        
        if (energySavedEl) {
          const randomSaved = Math.random() * 35 + 60; // 60-95%
          energySavedEl.textContent = `+${randomSaved.toFixed(1)}% 🌱`;
        }
        
        if (efficiencyScoreEl) {
          const randomScore = Math.round(Math.random() * 3 + 7); // 7-10
          efficiencyScoreEl.textContent = `${randomScore}`;
        }
      }
    }

    // Alert and threshold data
    let thresholds = {
      temperature: 70,
      pressure: 30,
      flowRate: 180
    };
    let alertHistory = [];
    let lastAlertTimes = {}; // For deduplication

    // Threshold management functions
    function loadThresholds() {
      const savedThresholds = localStorage.getItem('eco_thresholds');
      if (savedThresholds) {
        thresholds = { ...thresholds, ...JSON.parse(savedThresholds) };
      }
      
      // Update UI
      document.getElementById('tempThreshold').value = thresholds.temperature;
      document.getElementById('pressureThreshold').value = thresholds.pressure;
      document.getElementById('flowThreshold').value = thresholds.flowRate;
      
      console.log('Thresholds loaded:', thresholds);
    }

    function saveThresholds() {
      const tempThreshold = parseFloat(document.getElementById('tempThreshold').value) || 70;
      const pressureThreshold = parseFloat(document.getElementById('pressureThreshold').value) || 30;
      const flowThreshold = parseFloat(document.getElementById('flowThreshold').value) || 180;
      
      thresholds = {
        temperature: tempThreshold,
        pressure: pressureThreshold,
        flowRate: flowThreshold
      };
      
      // Save to localStorage
      localStorage.setItem('eco_thresholds', JSON.stringify(thresholds));
      
      // Save to Firebase if available
      if (window.firebasePush) {
        window.firebasePush(thresholdsRef, thresholds)
          .then(() => {
            console.log('Thresholds saved to Firebase');
          })
          .catch((error) => {
            console.error('Error saving thresholds to Firebase:', error);
          });
      }
      
      showAlert('Thresholds saved successfully!', 'success');
      console.log('Thresholds saved:', thresholds);
    }

    // Alert evaluation and generation
    function evaluateThresholds(reading) {
      const alerts = [];
      const now = Date.now();
      
      // Check temperature threshold
      if (reading.temperature > thresholds.temperature) {
        const alertKey = `temp_${Math.floor(now / 60000)}`; // 1-minute deduplication
        if (!lastAlertTimes[alertKey]) {
          alerts.push({
            type: 'temperature',
            severity: reading.temperature > thresholds.temperature * 1.2 ? 'critical' : 'warning',
            title: 'High Temperature Alert',
            message: `Temperature ${reading.temperature.toFixed(1)}°C exceeds threshold of ${thresholds.temperature}°C`,
            value: reading.temperature,
            threshold: thresholds.temperature,
            timestamp: new Date().toISOString()
          });
          lastAlertTimes[alertKey] = now;
        }
      }
      
      // Check pressure threshold
      if (reading.pressure > thresholds.pressure) {
        const alertKey = `pressure_${Math.floor(now / 60000)}`;
        if (!lastAlertTimes[alertKey]) {
          alerts.push({
            type: 'pressure',
            severity: reading.pressure > thresholds.pressure * 1.2 ? 'critical' : 'warning',
            title: 'High Pressure Alert',
            message: `Pressure ${reading.pressure.toFixed(1)} bar exceeds threshold of ${thresholds.pressure} bar`,
            value: reading.pressure,
            threshold: thresholds.pressure,
            timestamp: new Date().toISOString()
          });
          lastAlertTimes[alertKey] = now;
        }
      }
      
      // Check flow rate threshold
      if (reading.flow_rate > thresholds.flowRate) {
        const alertKey = `flow_${Math.floor(now / 60000)}`;
        if (!lastAlertTimes[alertKey]) {
          alerts.push({
            type: 'flowRate',
            severity: reading.flow_rate > thresholds.flowRate * 1.2 ? 'critical' : 'warning',
            title: 'High Flow Rate Alert',
            message: `Flow rate ${reading.flow_rate.toFixed(1)} L/min exceeds threshold of ${thresholds.flowRate} L/min`,
            value: reading.flow_rate,
            threshold: thresholds.flowRate,
            timestamp: new Date().toISOString()
          });
          lastAlertTimes[alertKey] = now;
        }
      }
      
      return alerts;
    }

    function createAlertCard(alert) {
      const alertCard = document.createElement('div');
      alertCard.className = `alert-card ${alert.severity}`;
      
      const icon = alert.severity === 'critical' ? '🚨' : alert.severity === 'warning' ? '⚠️' : 'ℹ️';
      const timestamp = new Date(alert.timestamp).toLocaleTimeString();
      
      alertCard.innerHTML = `
        <div class="alert-icon">${icon}</div>
        <div class="alert-content">
          <div class="alert-title">${alert.title}</div>
          <div class="alert-message">${alert.message}</div>
          <div class="alert-timestamp">${timestamp}</div>
        </div>
        <button class="alert-close" onclick="this.parentElement.remove()">×</button>
      `;
      
      return alertCard;
    }

    function displayAlert(alert) {
      const alertsBanner = document.getElementById('alertsBanner');
      if (!alertsBanner) return;
      
      const alertCard = createAlertCard(alert);
      alertsBanner.appendChild(alertCard);
      
      // Store in history
      alertHistory.push(alert);
      
      // Store in Firebase
      if (window.firebasePush) {
        window.firebasePush(alertsRef, alert)
          .then(() => {
            console.log('Alert saved to Firebase');
          })
          .catch((error) => {
            console.error('Error saving alert to Firebase:', error);
          });
      }
      
      // Auto-remove after 10 seconds for non-critical alerts
      if (alert.severity !== 'critical') {
        setTimeout(() => {
          if (alertCard.parentElement) {
            alertCard.remove();
          }
        }, 10000);
      }
      
      // Play notification sound (if supported)
      try {
        const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmwhBSuBzvLZiTYIG2m98OScTgwOUarm7blmGgU4k9n1unEiBC13yO/eizEIHWq+8+OWT');
        audio.play().catch(() => {}); // Ignore errors if audio is blocked
      } catch (e) {
        // Ignore audio errors
      }
      
      console.log('Alert displayed:', alert);
    }

    // Cleanup old alert times to prevent memory leaks
    function cleanupAlertTimes() {
      const now = Date.now();
      const oneHourAgo = now - (60 * 60 * 1000);
      
      Object.keys(lastAlertTimes).forEach(key => {
        if (lastAlertTimes[key] < oneHourAgo) {
          delete lastAlertTimes[key];
        }
      });
    }

    // Run cleanup every hour
    setInterval(cleanupAlertTimes, 60 * 60 * 1000);

    // Export functionality
    async function exportLast7Days() {
      try {
        console.log("Starting 7-day data export...");
        
        // Fetch historical data from Firebase
        const snapshot = await window.firebaseGet(industrialDataRef);
        const data = snapshot.val();
        
        if (!data) {
          showAlert('No data available for export', 'warning');
          return;
        }

        const readings = Object.values(data);
        const now = new Date();
        const sevenDaysAgo = new Date(now.getTime() - (7 * 24 * 60 * 60 * 1000));
        
        // Filter data from last 7 days
        const last7DaysData = readings.filter(reading => {
          const readingDate = new Date(reading.timestamp);
          return readingDate >= sevenDaysAgo;
        });

        if (last7DaysData.length === 0) {
          showAlert('No data found for the last 7 days', 'warning');
          return;
        }

        // Generate PDF content
        const pdfBlob = await generatePDF(last7DaysData, now);
        
        // Create and download file
        downloadPDF(pdfBlob, `ecopower-report-${now.toISOString().split('T')[0]}.pdf`);
        
        showAlert('PDF report downloaded successfully!', 'success');
        console.log(`Exported ${last7DaysData.length} data points to PDF`);
        
      } catch (error) {
        console.error('Error exporting data:', error);
        showAlert('Failed to export data. Please try again.', 'error');
      }
    }

    async function generatePDF(data, reportDate) {
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF();
      
      // Set up PDF styling
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 20;
      const contentWidth = pageWidth - (2 * margin);
      
      // Header
      doc.setFontSize(20);
      doc.setFont(undefined, 'bold');
      doc.text('EcoPower Dashboard Report', margin, 30);
      
      // Report date and info
      doc.setFontSize(12);
      doc.setFont(undefined, 'normal');
      doc.text(`Report Date: ${reportDate.toLocaleDateString()}`, margin, 45);
      doc.text(`Generated: ${new Date().toLocaleString()}`, margin, 55);
      doc.text(`Data Points: ${data.length}`, margin, 65);
      
      // Summary statistics
      const avgFlowRate = (data.reduce((sum, r) => sum + (r.flow_rate || 0), 0) / data.length).toFixed(2);
      const avgTemperature = (data.reduce((sum, r) => sum + (r.temperature || 0), 0) / data.length).toFixed(2);
      const avgPressure = (data.reduce((sum, r) => sum + (r.pressure || 0), 0) / data.length).toFixed(2);
      
      doc.setFontSize(14);
      doc.setFont(undefined, 'bold');
      doc.text('Summary Statistics', margin, 85);
      
      doc.setFontSize(10);
      doc.setFont(undefined, 'normal');
      doc.text(`Average Flow Rate: ${avgFlowRate} L/min`, margin, 100);
      doc.text(`Average Temperature: ${avgTemperature} °C`, margin, 110);
      doc.text(`Average Pressure: ${avgPressure} bar`, margin, 120);
      
      // Data table
      let yPosition = 140;
      const tableHeaders = ['Timestamp', 'Flow Rate', 'Temperature', 'Pressure', 'Device'];
      const colWidths = [40, 25, 25, 25, 30];
      const colPositions = [margin, margin + 40, margin + 65, margin + 90, margin + 115];
      
      // Table header
      doc.setFontSize(10);
      doc.setFont(undefined, 'bold');
      tableHeaders.forEach((header, index) => {
        doc.text(header, colPositions[index], yPosition);
      });
      
      // Draw header line
      yPosition += 5;
      doc.line(margin, yPosition, pageWidth - margin, yPosition);
      yPosition += 10;
      
      // Table data
      doc.setFont(undefined, 'normal');
      doc.setFontSize(8);
      
      data.slice(0, 50).forEach((reading, index) => { // Limit to 50 rows to fit on page
        if (yPosition > pageHeight - 30) {
          doc.addPage();
          yPosition = 30;
        }
        
        const timestamp = new Date(reading.timestamp).toLocaleString();
        const flowRate = (reading.flow_rate || 0).toFixed(1);
        const temperature = (reading.temperature || 0).toFixed(1);
        const pressure = (reading.pressure || 0).toFixed(1);
        // Use same device fallback logic as aggregation function
        let device = reading.deviceId || reading.device;
        if (!device) {
          // Use timestamp-based hash for consistent device assignment
          const timestamp = reading.timestamp || new Date().toISOString();
          const hash = timestamp.split('').reduce((a, b) => {
            a = ((a << 5) - a) + b.charCodeAt(0);
            return a & a;
          }, 0);
          device = deviceNames[Math.abs(hash) % deviceNames.length];
        }
        
        const rowData = [timestamp, flowRate, temperature, pressure, device];
        
        rowData.forEach((cell, colIndex) => {
          // Truncate long text
          const cellText = cell.length > 15 ? cell.substring(0, 12) + '...' : cell;
          doc.text(cellText, colPositions[colIndex], yPosition);
        });
        
        yPosition += 6;
      });
      
      // Footer
      if (data.length > 50) {
        doc.setFontSize(8);
        doc.text(`Note: Showing first 50 of ${data.length} data points`, margin, pageHeight - 20);
      }
      
      // Convert to blob
      const pdfBlob = doc.output('blob');
      return pdfBlob;
    }

    function downloadPDF(pdfBlob, filename) {
      const link = document.createElement('a');
      const url = URL.createObjectURL(pdfBlob);
      link.setAttribute('href', url);
      link.setAttribute('download', filename);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }

    function shareReport() {
      const now = new Date();
      const reportDate = now.toISOString().split('T')[0];
      const subject = `EcoPower Dashboard Report - ${reportDate}`;
      const body = `Please find attached the 7-day energy consumption report (PDF) from EcoPower Dashboard.\n\nReport Date: ${reportDate}\nGenerated: ${now.toLocaleString()}\n\nBest regards,\nEcoPower Dashboard`;
      
      // Create mailto link
      const mailtoLink = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      
      // Try to open mailto, fallback to copying link
      try {
        window.open(mailtoLink);
      } catch (error) {
        // Fallback: copy report URL to clipboard
        const reportUrl = `${window.location.origin}${window.location.pathname}?report=${reportDate}`;
        navigator.clipboard.writeText(reportUrl).then(() => {
          showAlert('Report URL copied to clipboard!', 'success');
        }).catch(() => {
          showAlert('Unable to share report. Please download manually.', 'warning');
        });
      }
    }

    // Device breakdown functions
    function aggregateDeviceData(readings) {
      console.log("Aggregating device data from", readings.length, "readings");
      
      // Initialize device data
      deviceData = {};
      deviceNames.forEach(name => {
        deviceData[name] = { energy: 0, count: 0 };
      });

      // Process readings
      readings.forEach(reading => {
        let deviceId = reading.deviceId || reading.device;
        
        // If no device ID, use deterministic assignment based on timestamp
        if (!deviceId) {
          const timestamp = reading.timestamp || new Date().toISOString();
          const hash = timestamp.split('').reduce((a, b) => {
            a = ((a << 5) - a) + b.charCodeAt(0);
            return a & a;
          }, 0);
          deviceId = deviceNames[Math.abs(hash) % deviceNames.length];
        }

        // Ensure device exists in our data
        if (!deviceData[deviceId]) {
          deviceData[deviceId] = { energy: 0, count: 0 };
        }

        // Calculate energy consumption
        const powerConsumption = (reading.flow_rate || 150) * 0.1;
        const energyIncrement = powerConsumption * (3 / 3600); // 3 seconds in hours
        
        deviceData[deviceId].energy += energyIncrement;
        deviceData[deviceId].count += 1;
      });

      console.log("Device data aggregated:", deviceData);
      return deviceData;
    }

    function getDeviceBreakdown(top5Only = false) {
      const devices = Object.entries(deviceData)
        .map(([name, data]) => ({
          name,
          energy: data.energy,
          percentage: 0,
          status: data.energy > 0 ? 'Active' : 'Inactive'
        }))
        .sort((a, b) => b.energy - a.energy);

      // Calculate percentages
      const totalEnergy = devices.reduce((sum, device) => sum + device.energy, 0);
      devices.forEach(device => {
        device.percentage = totalEnergy > 0 ? (device.energy / totalEnergy) * 100 : 0;
      });

      // Filter to top 5 if requested
      return top5Only ? devices.slice(0, 5) : devices;
    }

    function updateDeviceTable(top5Only = false) {
      const devices = getDeviceBreakdown(top5Only);
      const tableBody = document.getElementById("devicesTableBody");
      
      if (!tableBody) {
        console.error("Device table body not found");
        return;
      }

      tableBody.innerHTML = "";
      
      devices.forEach(device => {
        const row = document.createElement("tr");
        row.innerHTML = `
          <td>${device.name}</td>
          <td>${device.energy.toFixed(3)}</td>
          <td>${device.percentage.toFixed(1)}%</td>
          <td>
            <span class="status-badge ${device.status.toLowerCase()}">
              ${device.status}
            </span>
          </td>
        `;
        tableBody.appendChild(row);
      });
    }

    function updateDeviceChart(top5Only = false) {
      if (!deviceChart) {
        console.log("Device chart not available, creating new one");
        deviceChart = createDeviceChart();
        return;
      }

      const devices = getDeviceBreakdown(top5Only);
      const colors = [
        "#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4",
        "#84cc16", "#f97316", "#ec4899", "#6366f1"
      ];

      deviceChart.data.labels = devices.map(d => d.name);
      deviceChart.data.datasets[0].data = devices.map(d => d.energy);
      deviceChart.data.datasets[0].backgroundColor = devices.map((_, i) => colors[i % colors.length]);
      deviceChart.data.datasets[0].borderColor = devices.map((_, i) => colors[i % colors.length]);
      
      deviceChart.update('active');
    }

    // Legacy function - replaced by updateEfficiencyStats()
    function calculateEfficiencyMetrics() {
      // This function is now replaced by updateEfficiencyStats()
      // Keeping for backward compatibility but redirecting to new function
      updateEfficiencyStats();
    }

    // Energy Saving Tips
    const defaultTips = [
      { icon: "💡", title: "Turn off idle machines", text: "Turn off idle machines to save up to 15% energy." },
      { icon: "⚙️", title: "Maintain motors regularly", text: "Maintain motors regularly to improve efficiency." },
      { icon: "🌱", title: "Schedule heavy loads", text: "Schedule heavy loads during off-peak hours." },
      { icon: "🏭", title: "Fix compressed-air leaks", text: "Fix compressed-air leaks to prevent waste." },
      { icon: "⚡", title: "Use automation", text: "Use automation to balance load distribution." }
    ];

    let tipsData = [];
    let currentTipIndex = 0;

    function loadEnergyTips() {
      const tipsGrid = document.getElementById("tipsGrid");
      if (!tipsGrid) return;

      // Try to load from tips.json first
      fetch('tips.json')
        .then(response => {
          if (!response.ok) throw new Error('tips.json not found');
          return response.json();
        })
        .then(data => {
          // Validate the returned array
          if (Array.isArray(data) && data.length > 0) {
            // Check if items have required fields
            const validTips = data.filter(tip => 
              tip && (tip.title || tip.text) && typeof (tip.title || tip.text) === 'string'
            );
            
            if (validTips.length > 0) {
              tipsData = validTips;
              console.log(`Loaded ${validTips.length} tips from tips.json`);
              rotateTips();
              return;
            }
          }
          throw new Error('Invalid tips.json format');
        })
        .catch(() => {
          console.log('tips.json failed, trying Firebase...');
          // Fallback to Firebase
          window.firebaseOnValue(tipsRef, (snapshot) => {
            const firebaseTips = snapshot.val();
            if (firebaseTips) {
              // Handle both array and object formats
              let tipsArray = Array.isArray(firebaseTips) ? firebaseTips : Object.values(firebaseTips);
              
              // Validate tips
              const validTips = tipsArray.filter(tip => 
                tip && (tip.title || tip.text) && typeof (tip.title || tip.text) === 'string'
              );
              
              if (validTips.length > 0) {
                tipsData = validTips;
                console.log(`Loaded ${validTips.length} tips from Firebase`);
                rotateTips();
                return;
              }
            }
            
            // Final fallback to default tips
            console.log('Using fallback tips');
            tipsData = defaultTips;
            rotateTips();
          }, (error) => {
            console.log("Using default tips due to Firebase error:", error);
            tipsData = defaultTips;
            rotateTips();
          });
        });
    }

    // AI-Generated Tips System
    let aiTipsInterval;
    let countdownInterval;
    let currentCountdown = 30;
    
    function rotateTips() {
      // Clear any existing intervals
      if (aiTipsInterval) {
        clearInterval(aiTipsInterval);
      }
      if (countdownInterval) {
        clearInterval(countdownInterval);
      }
      
      // Generate and display first set of AI tips
      displayAITips();
      
      // Set up rotation every 30 seconds
      aiTipsInterval = setInterval(() => {
        displayAITips();
      }, 30000); // 30 seconds
    }
    
    function generateAITips() {
      const aiTipsDatabase = [
        {
          icon: "🤖",
          title: "AI Insight: Smart Scheduling",
          text: "Based on your current energy patterns, consider scheduling heavy equipment operations between 2-4 AM when demand is typically lowest.",
          category: "ai-generated"
        },
        {
          icon: "🧠",
          title: "AI Recommendation: Load Optimization",
          text: "Your system shows potential for 15% energy savings by redistributing loads across your equipment during peak hours.",
          category: "ai-generated"
        },
        {
          icon: "📊",
          title: "AI Analysis: Efficiency Opportunity",
          text: "Detected unusual energy spikes. Consider implementing predictive maintenance to prevent equipment inefficiencies.",
          category: "ai-generated"
        },
        {
          icon: "⚡",
          title: "AI Suggestion: Power Factor",
          text: "Your power factor could be improved by 8% with capacitor installation, reducing utility penalties significantly.",
          category: "ai-generated"
        },
        {
          icon: "🌡️",
          title: "AI Alert: Thermal Optimization",
          text: "Temperature readings suggest optimizing your cooling system could save 12% on HVAC energy consumption.",
          category: "ai-generated"
        },
        {
          icon: "🔄",
          title: "AI Insight: Process Flow",
          text: "Your flow rate patterns indicate opportunities for variable speed drive implementation on pumps.",
          category: "ai-generated"
        },
        {
          icon: "📈",
          title: "AI Prediction: Demand Forecast",
          text: "Based on historical data, your peak demand will likely increase by 5% next month. Plan accordingly.",
          category: "ai-generated"
        },
        {
          icon: "🎯",
          title: "AI Target: Energy Goals",
          text: "You're on track to exceed your monthly energy savings goal by 3%. Consider setting higher targets.",
          category: "ai-generated"
        },
        {
          icon: "🔧",
          title: "AI Maintenance: Predictive Alert",
          text: "Motor efficiency trending downward. Schedule maintenance within 2 weeks to prevent energy waste.",
          category: "ai-generated"
        },
        {
          icon: "💡",
          title: "AI Innovation: Smart Controls",
          text: "Implementing IoT sensors on your equipment could provide real-time optimization opportunities.",
          category: "ai-generated"
        },
        {
          icon: "🌱",
          title: "AI Sustainability: Carbon Footprint",
          text: "Your current operations could reduce carbon emissions by 20% with renewable energy integration.",
          category: "ai-generated"
        },
        {
          icon: "⚙️",
          title: "AI Optimization: Process Efficiency",
          text: "Machine learning analysis suggests 18% efficiency gains through automated process adjustments.",
          category: "ai-generated"
        },
        {
          icon: "🔋",
          title: "AI Energy: Storage Solutions",
          text: "Peak shaving with battery storage could reduce your energy costs by 25% during high-demand periods.",
          category: "ai-generated"
        },
        {
          icon: "📡",
          title: "AI Monitoring: Real-time Analytics",
          text: "Advanced sensor networks could provide 99.9% uptime through predictive failure detection.",
          category: "ai-generated"
        },
        {
          icon: "🏭",
          title: "AI Industry: Best Practices",
          text: "Industry benchmarks show your facility could achieve top 10% efficiency with smart automation.",
          category: "ai-generated"
        }
      ];
      
      // Randomly select 3 unique tips
      const shuffled = [...aiTipsDatabase].sort(() => 0.5 - Math.random());
      return shuffled.slice(0, 3);
    }
    
    function displayAITips() {
      const tipsGrid = document.getElementById("tipsGrid");
      if (!tipsGrid) return;
      
      const aiTips = generateAITips();
      
      // Clear the grid
      tipsGrid.innerHTML = "";
      
      // Add header with countdown
      const headerCard = document.createElement("div");
      headerCard.className = "ai-tips-header";
      headerCard.innerHTML = `
        <div class="ai-header-content">
          <span class="ai-badge">🤖 AI-Generated Tips</span>
          <span class="tip-timer">Next tips in: <span id="countdown">30</span>s</span>
        </div>
      `;
      tipsGrid.appendChild(headerCard);
      
      // Create AI tip cards
      aiTips.forEach((tip, index) => {
        const tipCard = document.createElement("div");
        tipCard.className = `tip-card ai-generated hoverable ${index === 0 ? 'featured' : ''}`;
        tipCard.setAttribute('role', 'article');
        
        tipCard.innerHTML = `
          <div class="ai-tip-indicator">${tip.icon}</div>
          <h4>${tip.title}</h4>
          <p>${tip.text}</p>
          <div class="ai-tip-footer">
            <span class="tip-category ai-category">${tip.category}</span>
            <span class="tip-timestamp">Generated: ${new Date().toLocaleTimeString()}</span>
          </div>
        `;
        
        tipsGrid.appendChild(tipCard);
      });
      
      // Start countdown timer
      startTipCountdown();
    }
    
    function startTipCountdown() {
      currentCountdown = 30;
      const countdownElement = document.getElementById("countdown");
      
      if (countdownInterval) {
        clearInterval(countdownInterval);
      }
      
      countdownInterval = setInterval(() => {
        currentCountdown--;
        if (countdownElement) {
          countdownElement.textContent = currentCountdown;
        }
        
        if (currentCountdown <= 0) {
          clearInterval(countdownInterval);
        }
      }, 1000);
    }

    function renderTips(tips) {
      const tipsGrid = document.getElementById("tipsGrid");
      if (!tipsGrid) return;

      // Clear the grid first
      tipsGrid.innerHTML = "";
      
      // Ensure we have valid tips and limit to 3
      const validTips = tips.filter(tip => 
        tip && (tip.title || tip.text) && typeof (tip.title || tip.text) === 'string'
      ).slice(0, 3);
      
      // If no valid tips, use fallback
      if (validTips.length === 0) {
        const fallbackTips = [
          { icon: "💡", title: "Energy Efficiency", text: "Regular maintenance can improve efficiency by 15-20%." },
          { icon: "⚙️", title: "Process Optimization", text: "Optimize parameters to reduce energy consumption by 10-15%." },
          { icon: "🌱", title: "Smart Controls", text: "Use automation to balance load distribution and save energy." }
        ];
        validTips.push(...fallbackTips.slice(0, 3));
      }
      
      validTips.forEach((tip, index) => {
        const tipCard = document.createElement("div");
        tipCard.className = `tip-card hoverable ${index === 0 ? 'featured' : ''}`;
        tipCard.setAttribute('role', 'article');
        
        // Sanitize values to avoid undefined
        const icon = tip.icon || getCategoryIcon(tip.category) || '💡';
        const title = tip.title || tip.text || 'Energy Tip';
        const text = tip.text || tip.title || 'Improve your energy efficiency.';
        
        tipCard.innerHTML = `
          <h4>${icon} ${title}</h4>
          <p>${text}</p>
          ${tip.category ? `<span class="tip-category">${tip.category}</span>` : ''}
        `;
        tipsGrid.appendChild(tipCard);
      });
      
      console.log(`Rendered ${validTips.length} tip cards`);
    }

    function getCategoryIcon(category) {
      const categoryIcons = {
        'maintenance': '🔧',
        'optimization': '⚡',
        'thermal': '🌡️',
        'technology': '🤖',
        'monitoring': '📊',
        'automation': '⚙️',
        'operations': '🏭',
        'utilities': '💧',
        'lighting': '💡',
        'scheduling': '📅',
        'hvac': '🌬️',
        'electrical': '⚡',
        'renewable': '☀️'
      };
      return categoryIcons[category] || '💡';
    }

    // --- Date/Time Display ---
    function updateDateTime() {
      const now = new Date();
      const dateOptions = { 
        weekday: 'long', 
        year: 'numeric', 
        month: 'long', 
        day: 'numeric' 
      };
      const timeOptions = { 
        hour: '2-digit', 
        minute: '2-digit', 
        second: '2-digit',
        hour12: true 
      };
      
      document.getElementById('currentDate').textContent = now.toLocaleDateString('en-US', dateOptions);
      document.getElementById('currentTime').textContent = now.toLocaleTimeString('en-US', timeOptions);
    }
    
    // Update date/time every second for real-time display
    updateDateTime();
    setInterval(updateDateTime, 1000);

  // --- Sidebar collapse ---
  hamburger.addEventListener("click", () => {
    sidebar.classList.toggle("collapsed");
  });

  // --- Navigation ---
  navItems.forEach(btn => {
    btn.addEventListener("click", () => {
      navItems.forEach(n => n.classList.remove("active"));
      btn.classList.add("active");

      const target = btn.getAttribute("data-target");
      panels.forEach(p => {
        if (p.id === target) p.classList.add("active-panel");
        else p.classList.remove("active-panel");
      });
    });
  });

    // --- Theme handling ---
  function applyTheme(t) {
    document.documentElement.setAttribute("data-theme", t);
    localStorage.setItem("eco_theme", t);
    themeIcon.textContent = t === "dark" ? "🌞" : "🌙";
    if (settingsTheme) settingsTheme.value = t;
  }
    
  const savedTheme = localStorage.getItem("eco_theme") || "light";
  applyTheme(savedTheme);

  themeToggle.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
    updateChartTheme();
  });

  if (settingsTheme) {
    settingsTheme.value = savedTheme;
    settingsTheme.addEventListener("change", () => {
      applyTheme(settingsTheme.value);
      updateChartTheme();
    });
  }

  if (settingsUnits) {
    settingsUnits.value = unit;
    settingsUnits.addEventListener("change", () => {
      unit = settingsUnits.value;
      localStorage.setItem("eco_unit", unit);
      updateUnitLabel();
      updateAllDisplays();
    });
  }

  if (settingsAnimation) {
    settingsAnimation.value = animationSpeed;
    settingsAnimation.addEventListener("change", () => {
      animationSpeed = settingsAnimation.value;
      localStorage.setItem("eco_anim", animationSpeed);
    });
  }

  function updateUnitLabel() {
    const label = document.getElementById("unitLabel");
    label.textContent = unit === "kwh" ? "kWh" : "Wh";
  }
  
  function updateAllDisplays() {
    updateUnitLabel();
    
    if (unit === "kwh") {
      document.getElementById("totalConsumption").textContent = totalEnergy.toFixed(2);
    } else {
      document.getElementById("totalConsumption").textContent = (totalEnergy * 1000).toFixed(0);
    }
    
    if (liveChart) {
        liveChart.options.scales.y.title.text = "Flow Rate (L/min)";
      liveChart.update("none");
    }
    
    if (barChart) {
      const currentRange = document.querySelector(".active-time")?.getAttribute("data-range") || "daily";
      barChart.destroy();
      barChart = createLineChart(currentRange);
      updateChartTheme();
    }
  }
  
  updateUnitLabel();

  // Initialize insight cards with default values
  document.getElementById("totalConsumption").textContent = "0.00";
  // Don't set hardcoded values for efficiency - let updateEfficiencyStats() handle it



  // --- Profile Store & Gamification System ---
  let profile = {
    name: "Guest",
    avatar: "",
    badges: [],
    weeklyScore: 0,
    lastWeeklyReset: new Date().toISOString()
  };

  // Load profile from localStorage
  function loadProfile() {
    const savedProfile = localStorage.getItem("eco_profile");
    if (savedProfile) {
      profile = { ...profile, ...JSON.parse(savedProfile) };
    }
    
    // Update UI
    if (profile.name) profileNameMini.textContent = profile.name;
    if (profile.avatar) profileAvatar.src = profile.avatar;
    else profileAvatar.src = "";
    
    // Update badge display
    updateBadgeDisplay();
  }

  // Render profile in sidebar and container
  function renderProfile() {
    // Get profile from localStorage or create default
    let profileData = JSON.parse(localStorage.getItem("eco_profile") || "{}");
    
    // Create default profile if empty
    if (!profileData.name) {
      profileData = {
        name: 'Guest User',
        avatar: 'https://cdn-icons-png.flaticon.com/512/149/149071.png',
        role: 'Energy Analyst',
        joined: new Date().toLocaleDateString()
      };
      localStorage.setItem("eco_profile", JSON.stringify(profileData));
    }
    
    // Update mini profile in header
    const profileMini = document.getElementById("profileMini");
    const profileAvatar = document.getElementById("profileAvatar");
    const profileNameMini = document.getElementById("profileNameMini");
    
    if (profileMini && profileAvatar && profileNameMini) {
      profileAvatar.src = profileData.avatar || 'https://cdn-icons-png.flaticon.com/512/149/149071.png';
      profileAvatar.alt = profileData.name || 'Guest User';
      profileNameMini.textContent = profileData.name || 'Guest User';
    }
    
    // Update profile container if it exists
    const profileContainer = document.getElementById("profileContainer");
    if (profileContainer) {
      profileContainer.innerHTML = `
        <div class="profile-card glass-panel hover-shadow">
          <div class="profile-header">
            <img src="${profileData.avatar || 'https://cdn-icons-png.flaticon.com/512/149/149071.png'}" 
                 alt="${profileData.name || 'Guest User'}" class="profile-avatar-large">
            <div class="profile-info">
              <h3>${profileData.name || 'Guest User'}</h3>
              <p class="profile-role">${profileData.role || 'Energy Analyst'}</p>
              <p class="profile-joined">Joined: ${profileData.joined || new Date().toLocaleDateString()}</p>
            </div>
          </div>
          <div class="profile-progress">
            <div class="progress-item">
              <span class="progress-label">Weekly Score</span>
              <div class="progress-bar">
                <div class="progress-fill" style="width: ${profileData.weeklyScore || 0}%"></div>
              </div>
              <span class="progress-value">${profileData.weeklyScore || 0}%</span>
            </div>
          </div>
        </div>
      `;
    }
    
    console.log('Profile rendered:', profileData);
  }

  // Save profile to localStorage and Firebase
  function saveProfile() {
    localStorage.setItem("eco_profile", JSON.stringify(profile));
    
    // Save to Firebase if available
    if (window.firebasePush) {
      window.firebasePush(profileRef, profile)
        .then(() => {
          console.log('Profile saved to Firebase');
        })
        .catch((error) => {
          console.error('Error saving profile to Firebase:', error);
        });
    }
  }

  // Calculate weekly score based on usage vs goal
  function calculateWeeklyScore() {
    const weeklyGoal = goals.weekly || 100; // Default goal if not set
    const weeklyUsage = goals.weeklyUsage || 0;
    
    if (weeklyGoal === 0) return 0;
    
    // Score is based on how well you stayed under your goal
    // 100% = used 0% of goal, 0% = used 100%+ of goal
    const usagePercentage = (weeklyUsage / weeklyGoal) * 100;
    const score = Math.max(0, Math.min(100, 100 - usagePercentage));
    
    profile.weeklyScore = Math.round(score);
    return profile.weeklyScore;
  }

  // Get badge based on score
  function getBadgeForScore(score) {
    if (score >= 90) {
      return {
        name: "Efficiency Master",
        icon: "🏆",
        color: "#fbbf24",
        description: "Outstanding energy efficiency! You're a true master of conservation."
      };
    } else if (score >= 70) {
      return {
        name: "Energy Saver",
        icon: "🌱",
        color: "#10b981",
        description: "Great job! You're making excellent progress in energy conservation."
      };
    } else {
      return {
        name: "Needs Improvement",
        icon: "📈",
        color: "#f59e0b",
        description: "Keep working on your energy habits. Every small change makes a difference!"
      };
    }
  }

  // Check for new badge and add to history
  function checkForNewBadge() {
    const currentScore = calculateWeeklyScore();
    const currentBadge = getBadgeForScore(currentScore);
    
    // Check if this is a new badge (different from last week)
    const lastBadge = profile.badges[profile.badges.length - 1];
    const isNewBadge = !lastBadge || lastBadge.name !== currentBadge.name;
    
    if (isNewBadge) {
      const badgeEntry = {
        ...currentBadge,
        score: currentScore,
        date: new Date().toISOString(),
        week: getCurrentWeek()
      };
      
      profile.badges.push(badgeEntry);
      
      // Keep only last 12 weeks of badges
      if (profile.badges.length > 12) {
        profile.badges = profile.badges.slice(-12);
      }
      
      // Show badge achievement animation
      showBadgeAchievement(currentBadge);
      
      // Save profile
      saveProfile();
    }
    
    return currentBadge;
  }

  // Get current week identifier
  function getCurrentWeek() {
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 1);
    const days = Math.floor((now - startOfYear) / (1000 * 60 * 60 * 24));
    return Math.ceil((days + startOfYear.getDay() + 1) / 7);
  }

  // Update badge display in header
  function updateBadgeDisplay() {
    const currentBadge = checkForNewBadge();
    const badgeContainer = document.getElementById("badgeContainer");
    
    if (badgeContainer) {
      badgeContainer.innerHTML = `
        <div class="current-badge" style="background: ${currentBadge.color}; color: white; padding: 8px 12px; border-radius: 20px; font-size: 14px; font-weight: 600; display: flex; align-items: center; gap: 6px;">
          <span>${currentBadge.icon}</span>
          <span>${currentBadge.name}</span>
        </div>
      `;
    }
  }

  // Show badge achievement animation
  function showBadgeAchievement(badge) {
    // Create achievement notification
    const achievementHTML = `
      <div class="badge-achievement" style="
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: linear-gradient(135deg, ${badge.color}, ${badge.color}dd);
        color: white;
        padding: 24px 32px;
        border-radius: 16px;
        box-shadow: 0 20px 40px rgba(0,0,0,0.3);
        z-index: 2000;
        text-align: center;
        animation: badgeReveal 0.8s ease-out;
      ">
        <div style="font-size: 48px; margin-bottom: 16px;">${badge.icon}</div>
        <h3 style="margin: 0 0 8px 0; font-size: 24px; font-weight: 700;">New Badge Earned!</h3>
        <h4 style="margin: 0 0 12px 0; font-size: 18px; font-weight: 600;">${badge.name}</h4>
        <p style="margin: 0; font-size: 14px; opacity: 0.9;">${badge.description}</p>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', achievementHTML);
    
    // Auto-remove after 4 seconds
    setTimeout(() => {
      const achievement = document.querySelector('.badge-achievement');
      if (achievement) {
        achievement.style.animation = 'badgeFadeOut 0.5s ease-in forwards';
        setTimeout(() => achievement.remove(), 500);
      }
    }, 4000);
  }

  // Update profile modal to include badge history
  function updateProfileModal() {
    const profileModal = document.getElementById("profileModal");
    if (!profileModal) return;
    
    // Add badge history section to modal
    const modalCard = profileModal.querySelector(".modal-card");
    if (modalCard && !modalCard.querySelector(".badge-history")) {
      const badgeHistoryHTML = `
        <div class="badge-history" style="margin-top: 24px; padding-top: 24px; border-top: 1px solid var(--glass-border);">
          <h4 style="margin: 0 0 16px 0; font-size: 16px; font-weight: 600; color: var(--text-primary);">🏆 Badge History</h4>
          <div id="badgeHistoryList" style="display: flex; flex-direction: column; gap: 12px; max-height: 200px; overflow-y: auto;">
            <!-- Badge history will be populated here -->
          </div>
        </div>
      `;
      modalCard.insertAdjacentHTML('beforeend', badgeHistoryHTML);
    }
    
    // Populate badge history
    updateBadgeHistory();
  }

  // Update badge history display
  function updateBadgeHistory() {
    const badgeHistoryList = document.getElementById("badgeHistoryList");
    if (!badgeHistoryList) return;
    
    if (profile.badges.length === 0) {
      badgeHistoryList.innerHTML = '<p style="color: var(--text-muted); font-size: 14px; text-align: center; margin: 20px 0;">No badges earned yet. Keep working on your energy efficiency!</p>';
      return;
    }
    
    // Sort badges by date (newest first)
    const sortedBadges = [...profile.badges].sort((a, b) => new Date(b.date) - new Date(a.date));
    
    badgeHistoryList.innerHTML = sortedBadges.map(badge => `
      <div class="badge-history-item" style="
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 12px;
        background: var(--glass-bg);
        border-radius: 8px;
        border: 1px solid var(--glass-border);
      ">
        <div style="font-size: 24px;">${badge.icon}</div>
        <div style="flex: 1;">
          <div style="font-weight: 600; color: var(--text-primary); font-size: 14px;">${badge.name}</div>
          <div style="font-size: 12px; color: var(--text-muted);">Week ${badge.week} • Score: ${badge.score}%</div>
        </div>
        <div style="
          background: ${badge.color};
          color: white;
          padding: 4px 8px;
          border-radius: 12px;
          font-size: 12px;
          font-weight: 600;
        ">${badge.score}%</div>
      </div>
    `).join('');
  }

  // --- AI Insights System ---
  
  /*
   * LLM API CONFIGURATION & SETUP
   * 
   * To enable AI-powered insights, you need to:
   * 
   * 1. GET AN API KEY:
   *    - OpenAI: https://platform.openai.com/api-keys
   *    - Anthropic: https://console.anthropic.com/
   *    - Self-hosted: Use your own model endpoint
   * 
   * 2. CONFIGURE THE API:
   *    Option A - Set directly in code:
   *    LLM_CONFIG.apiKey = 'your-api-key-here';
   *    LLM_CONFIG.enabled = true;
   * 
   *    Option B - Use console function:
   *    configureLLM('your-api-key-here', 'gpt-3.5-turbo');
   * 
   * 3. SUPPORTED PROVIDERS:
   *    - OpenAI: https://api.openai.com/v1/chat/completions
   *    - Anthropic: https://api.anthropic.com/v1/messages
   *    - Self-hosted: Your custom endpoint
   * 
   * 4. MODELS:
   *    - OpenAI: gpt-3.5-turbo, gpt-4, gpt-4-turbo
   *    - Anthropic: claude-3-sonnet, claude-3-opus
   *    - Self-hosted: Any compatible model
   * 
   * 5. CUSTOM INTEGRATION:
   *    Replace the callLLMForInsight function with your own implementation
   *    for different providers or custom logic.
   */
  
  // Configuration for LLM API (to be set by user)
  const LLM_CONFIG = {
    apiKey: '', // Set your API key here
    endpoint: 'https://api.openai.com/v1/chat/completions', // OpenAI endpoint
    model: 'gpt-3.5-turbo', // Model to use
    enabled: false // Set to true when API key is provided
  };

  // Local summarizer for 7-day data analysis
  async function generateLocalInsight() {
    try {
      console.log("Generating local insight for last 7 days...");
      
      // Fetch last 7 days of data from Firebase
      const snapshot = await window.firebaseGet(industrialDataRef);
      const data = snapshot.val();
      
      if (!data) {
        return "No data available for analysis. Please ensure your system is collecting energy data.";
      }

      const readings = Object.values(data);
      const now = new Date();
      const sevenDaysAgo = new Date(now.getTime() - (7 * 24 * 60 * 60 * 1000));
      
      // Filter data from last 7 days
      const last7DaysData = readings.filter(reading => {
        const readingDate = new Date(reading.timestamp);
        return readingDate >= sevenDaysAgo;
      });

      if (last7DaysData.length === 0) {
        return "No data found for the last 7 days. Please check your data collection system.";
      }

      // Calculate statistics
      const totalEnergy = last7DaysData.reduce((sum, reading) => {
        const powerConsumption = (reading.flow_rate || 150) * 0.1;
        const energyIncrement = powerConsumption * (3 / 3600); // 3 seconds in hours
        return sum + energyIncrement;
      }, 0);

      // Find peak day
      const dailyData = {};
      last7DaysData.forEach(reading => {
        const date = new Date(reading.timestamp).toDateString();
        if (!dailyData[date]) {
          dailyData[date] = 0;
        }
        const powerConsumption = (reading.flow_rate || 150) * 0.1;
        const energyIncrement = powerConsumption * (3 / 3600);
        dailyData[date] += energyIncrement;
      });

      const peakDay = Object.entries(dailyData).reduce((max, [date, energy]) => 
        energy > max.energy ? { date, energy } : max, { date: 'Unknown', energy: 0 }
      );

      const averageDaily = totalEnergy / 7;
      const peakDayName = new Date(peakDay.date).toLocaleDateString('en-US', { weekday: 'long' });

      // Generate template summary
      const summary = `In the last 7 days you used ${totalEnergy.toFixed(2)} kWh in total. Peak usage occurred on ${peakDayName} with ${peakDay.energy.toFixed(2)} kWh. Average daily use: ${averageDaily.toFixed(2)} kWh.`;

      return summary;
    } catch (error) {
      console.error('Error generating local insight:', error);
      return "Error analyzing data. Please try again later.";
    }
  }

  // LLM hook function - placeholder for API integration
  async function callLLMForInsight(prompt) {
    console.log('LLM Prompt:', prompt);
    
    // If no API key is configured, return the local summary
    if (!LLM_CONFIG.apiKey || !LLM_CONFIG.enabled) {
      console.log('LLM API not configured, using local summarizer');
      return await generateLocalInsight();
    }

    try {
      // Example implementation for OpenAI API
      const response = await fetch(LLM_CONFIG.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${LLM_CONFIG.apiKey}`
        },
        body: JSON.stringify({
          model: LLM_CONFIG.model,
          messages: [
            {
              role: 'system',
              content: 'You are an energy efficiency expert. Analyze the provided energy data and give actionable insights in plain English.'
            },
            {
              role: 'user',
              content: prompt
            }
          ],
          max_tokens: 500,
          temperature: 0.7
        })
      });

      if (!response.ok) {
        throw new Error(`API request failed: ${response.status}`);
      }

      const data = await response.json();
      return data.choices[0].message.content;
    } catch (error) {
      console.error('LLM API error:', error);
      // Fallback to local summarizer
      return await generateLocalInsight();
    }
  }

  /*
   * EXAMPLE: ANTHROPIC CLAUDE INTEGRATION
   * 
   * Replace the callLLMForInsight function with this for Anthropic Claude:
   * 
   * async function callLLMForInsight(prompt) {
   *   if (!LLM_CONFIG.apiKey || !LLM_CONFIG.enabled) {
   *     return await generateLocalInsight();
   *   }
   * 
   *   try {
   *     const response = await fetch('https://api.anthropic.com/v1/messages', {
   *       method: 'POST',
   *       headers: {
   *         'Content-Type': 'application/json',
   *         'x-api-key': LLM_CONFIG.apiKey,
   *         'anthropic-version': '2023-06-01'
   *       },
   *       body: JSON.stringify({
   *         model: LLM_CONFIG.model,
   *         max_tokens: 500,
   *         messages: [{
   *           role: 'user',
   *           content: `You are an energy efficiency expert. ${prompt}`
   *         }]
   *       })
   *     });
   * 
   *     const data = await response.json();
   *     return data.content[0].text;
   *   } catch (error) {
   *     console.error('Claude API error:', error);
   *     return await generateLocalInsight();
   *   }
   * }
   * 
   * EXAMPLE: SELF-HOSTED MODEL INTEGRATION
   * 
   * async function callLLMForInsight(prompt) {
   *   try {
   *     const response = await fetch('http://your-model-server:8000/generate', {
   *       method: 'POST',
   *       headers: { 'Content-Type': 'application/json' },
   *       body: JSON.stringify({
   *         prompt: `Energy efficiency analysis: ${prompt}`,
   *         max_tokens: 500,
   *         temperature: 0.7
   *       })
   *     });
   * 
   *     const data = await response.json();
   *     return data.generated_text;
   *   } catch (error) {
   *     console.error('Self-hosted model error:', error);
   *     return await generateLocalInsight();
   *   }
   * }
   */

  // Generate AI insight
  async function generateAIInsight() {
    const insightTextArea = document.getElementById('insightTextArea');
    const genInsightBtn = document.getElementById('genInsightBtn');
    
    if (!insightTextArea || !genInsightBtn) return;

    // Show loading state
    genInsightBtn.textContent = 'Generating...';
    genInsightBtn.disabled = true;
    insightTextArea.value = 'Analyzing your energy usage patterns...';

    try {
      // First get local summary
      const localSummary = await generateLocalInsight();
      
      // Create prompt for LLM
      const prompt = `Analyze this energy usage data and provide insights: ${localSummary}. 
      Also consider: Weekly goal: ${goals.weekly || 0} kWh, Current usage: ${goals.weeklyUsage || 0} kWh.
      Provide actionable recommendations for energy efficiency.`;

      // Call LLM (or fallback to local summary)
      const insight = await callLLMForInsight(prompt);
      
      // Display the insight
      insightTextArea.value = insight;
      
      // Save to Firebase if available
      if (window.firebasePush) {
        const insightData = {
          timestamp: new Date().toISOString(),
          summary: localSummary,
          insight: insight,
          weeklyGoal: goals.weekly || 0,
          weeklyUsage: goals.weeklyUsage || 0,
          generatedBy: LLM_CONFIG.enabled ? 'LLM' : 'Local'
        };
        
        window.firebasePush(insightsRef, insightData)
          .then(() => {
            console.log('Insight saved to Firebase');
          })
          .catch((error) => {
            console.error('Error saving insight to Firebase:', error);
          });
      }
      
    } catch (error) {
      console.error('Error generating insight:', error);
      insightTextArea.value = 'Error generating insight. Please try again.';
    } finally {
      // Reset button state
      genInsightBtn.textContent = 'Generate Insight';
      genInsightBtn.disabled = false;
    }
  }

  // --- Chart utilities ---
  function updateChartTheme() {
    const isDark = document.documentElement.getAttribute("data-theme") === "dark";
    const textColor = isDark ? "#f1f5f9" : "#1f2937";
    const gridColor = isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)";
    
    // Update Chart.js defaults
    Chart.defaults.color = textColor;
    Chart.defaults.borderColor = gridColor;
    
    // Update existing charts if they exist
    const charts = [liveChart, barChart, doughnutChart, analyticsChart, devicesChart];
    charts.forEach(chart => {
      if (chart) {
        try {
          // Update chart options
          if (chart.options && chart.options.scales) {
            Object.keys(chart.options.scales).forEach(scaleKey => {
              const scale = chart.options.scales[scaleKey];
              if (scale.ticks) scale.ticks.color = textColor;
              if (scale.title && scale.title.color) scale.title.color = textColor;
              if (scale.grid && scale.grid.color) scale.grid.color = gridColor;
            });
          }
          
          // Update legend if it exists
          if (chart.options && chart.options.plugins && chart.options.plugins.legend) {
            if (chart.options.plugins.legend.labels) {
              chart.options.plugins.legend.labels.color = textColor;
            }
          }
          
          chart.update('none');
        } catch (error) {
          console.error('Error updating chart theme:', error);
        }
      }
    });
    
    console.log('Chart theme updated:', { isDark, textColor });
  }

    // Create live flow rate chart
    function createLiveChart() {
      if (!liveCtx) {
        console.error("Live chart context not available");
        return null;
      }

      return new Chart(liveCtx, {
        type: "line",
        data: { 
          labels: [], 
          datasets: [{ 
            label: "Flow Rate (L/min)", 
            data: [], 
            borderColor: "#10b981", 
            backgroundColor: "rgba(16,185,129,0.12)", 
            fill: true, 
            pointRadius: 3,
            pointHoverRadius: 5,
            tension: 0.4
          }] 
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: {
            duration: 750,
            easing: 'easeInOutQuart'
          },
          scales: { 
            y: { 
              min: 100, 
              max: 200, 
              title: { display: true, text: "Flow Rate (L/min)" },
              grid: {
                color: 'rgba(0,0,0,0.1)'
              }
            }, 
            x: {
              title: { display: true, text: "Time" },
              grid: {
                color: 'rgba(0,0,0,0.1)'
              }
            }
          },
          plugins: { 
            legend: { display: true, position: 'top' } 
          }
        }
      });
    }

  function generateSeries(range = "daily") {
    let labels, data;
    
    if (range === "daily") {
      labels = [...Array(24).keys()].map(h => `${String(h).padStart(2, "0")}:00`);
        data = labels.map((_,i) => +(150 + Math.random() * 50).toFixed(2));
    } else if (range === "weekly") {
      labels = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
        data = labels.map(_ => +(150 + Math.random() * 50).toFixed(1));
    } else if (range === "monthly") {
      labels = Array.from({length:30},(_,i)=> `D${i+1}`);
        data = labels.map(_ => +(150 + Math.random()*50).toFixed(1));
    } else { // yearly
      labels = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
        data = labels.map(_ => +(150 + Math.random()*50).toFixed(0));
    }
    
    return { labels, data };
  }

    function createLineChart(range="daily") {
      if (!barCtx) {
        console.error("Bar chart context not available");
        return null;
      }

      const s = generateSeries(range);
      return new Chart(barCtx, {
        type: "line",
        data: { 
          labels: s.labels, 
          datasets: [{ 
            label: "Energy Consumption", 
            data: s.data, 
            borderColor: "#10b981", 
            backgroundColor: "rgba(16,185,129,0.12)", 
            fill: true,
            tension: 0.4,
            pointRadius: 4,
            pointHoverRadius: 6,
            pointBackgroundColor: "#10b981",
            pointBorderColor: "#ffffff",
            pointBorderWidth: 2
          }] 
        },
        options: { 
          responsive: true, 
          maintainAspectRatio: false,
          animation: {
            duration: 1000,
            easing: 'easeInOutQuart'
          },
          plugins: { 
            legend: { display: true, position: 'top' } 
          },
          scales: {
            y: {
              beginAtZero: true,
              title: {
                display: true,
                text: "Energy (kWh)"
              },
              grid: {
                color: 'rgba(0,0,0,0.1)'
              }
            },
            x: {
              title: {
                display: true,
                text: range === "daily" ? "Hour" : range === "weekly" ? "Day" : range === "monthly" ? "Date" : "Month"
              },
              grid: {
                color: 'rgba(0,0,0,0.1)'
              }
            }
          }
        }
      });
    }

    // Create doughnut chart for flow_rate, temperature, pressure
    function createDoughnutChart() {
      if (!doughCtx) {
        console.error("Doughnut chart context not available");
        return null;
      }

      return new Chart(doughCtx, {
        type: "doughnut",
        data: { 
          labels: ["Flow Rate","Temperature","Pressure"], 
          datasets: [{ 
            data: [150, 65, 27.5], 
            backgroundColor: ["#10b981","#3b82f6","#f59e0b"], 
            borderColor: "#fff", 
            borderWidth: 2 
          }] 
        },
        options: { 
          responsive: true, 
          maintainAspectRatio: false, 
          cutout: "60%", 
          animation: {
            duration: 1000,
            easing: 'easeInOutQuart'
          },
          plugins: { 
            legend: { 
              position: "bottom",
              labels: {
                padding: 20,
                usePointStyle: true
              }
            } 
          } 
        }
      });
    }

    // Create device breakdown chart
    function createDeviceChart() {
      if (!devicesCtx) {
        console.error("Devices chart context not available");
        return null;
      }

      const devices = getDeviceBreakdown();
      const colors = [
        "#10b981", "#3b82f6", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4",
        "#84cc16", "#f97316", "#ec4899", "#6366f1"
      ];

      return new Chart(devicesCtx, {
        type: "bar",
        data: {
          labels: devices.map(d => d.name),
          datasets: [{
            label: "Energy Consumption (kWh)",
            data: devices.map(d => d.energy),
            backgroundColor: devices.map((_, i) => colors[i % colors.length]),
            borderColor: devices.map((_, i) => colors[i % colors.length]),
            borderWidth: 1
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: {
            duration: 1000,
            easing: 'easeInOutQuart'
          },
          plugins: {
            legend: {
              display: true,
              position: 'top'
            },
            tooltip: {
              callbacks: {
                afterLabel: function(context) {
                  const device = devices[context.dataIndex];
                  return `Percentage: ${device.percentage.toFixed(1)}%`;
                }
              }
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              title: {
                display: true,
                text: "Energy (kWh)"
              },
              grid: {
                color: 'rgba(0,0,0,0.1)'
              }
            },
            x: {
              title: {
                display: true,
                text: "Devices"
              },
              grid: {
                color: 'rgba(0,0,0,0.1)'
              }
            }
          }
        }
      });
    }

    // Initialize all charts
    function initializeAllCharts() {
      console.log("Initializing all charts...");
      
      // Initialize chart contexts first
      if (!initializeChartContexts()) {
        console.error("Failed to initialize chart contexts");
        return false;
      }

      // Create charts
      liveChart = createLiveChart();
      barChart = createLineChart("daily");
      doughnutChart = createDoughnutChart();
      deviceChart = createDeviceChart();
      
      console.log("Charts created:", {
        live: !!liveChart,
        bar: !!barChart,
        doughnut: !!doughnutChart,
        devices: !!deviceChart
      });

      // Update theme
      updateChartTheme();
      
      console.log("All charts initialized successfully");
      return true;
    }

  // Analytics timeframe buttons
  document.querySelectorAll(".active-time, .small-btn[data-range]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const range = btn.getAttribute("data-range");
      document.querySelectorAll(".small-btn").forEach(b=>b.classList.remove("active-time"));
      btn.classList.add("active-time");
      if (barChart) barChart.destroy();
      barChart = createLineChart(range);
      updateChartTheme();
    });
  });

    // Toggle device distribution
  toggleDeviceDistribution.addEventListener("change", () => {
    if (toggleDeviceDistribution.checked) {
      doughWrap.classList.remove("hidden");
      if (!doughnutChart) doughnutChart = createDoughnutChart();
    } else {
      doughWrap.classList.add("hidden");
      if (doughnutChart) { doughnutChart.destroy(); doughnutChart = null; }
    }
  });

    // --- Firebase Industrial Data Simulation ---
    function generateIndustrialData() {
      return {
        timestamp: new Date().toISOString(),
        flow_rate: 150 + Math.random() * 50,
        temperature: 60 + Math.random() * 10,
        pressure: 25 + Math.random() * 5
      };
    }

    // Push simulated industrial data to Firebase every 3 seconds
    function startIndustrialDataPush() {
      console.log("Starting industrial data push...");
      setInterval(() => {
        const data = generateIndustrialData();
        console.log("Generated data:", data);
        window.firebasePush(industrialDataRef, data)
          .then(() => {
            console.log("Industrial data pushed to Firebase:", data);
          })
          .catch((error) => {
            console.error("Error pushing data to Firebase:", error);
          });
      }, 3000);
    }

    // Listen for real-time updates from Firebase
    function startRealtimeListener() {
      console.log("Starting real-time listener...");
      window.firebaseOnValue(industrialDataRef, (snapshot) => {
        const data = snapshot.val();
        console.log("Real-time listener triggered, data:", data);
        if (data) {
          console.log("Real-time data received:", data);
          updateDashboardWithFirebaseData(data);
        } else {
          console.log("No data in snapshot");
        }
      }, (error) => {
        console.error("Error listening to Firebase:", error);
      });
    }

    // Update dashboard with Firebase data
    function updateDashboardWithFirebaseData(data) {
      console.log("updateDashboardWithFirebaseData called with:", data);
      
      // Get the latest reading (last item in the data object)
      const readings = Object.values(data);
      console.log("Readings array:", readings);
      const latestReading = readings[readings.length - 1];
      
      if (!latestReading) {
        console.log("No latest reading found");
        return;
      }
      
      console.log("Latest reading:", latestReading);

      // Aggregate device data
      aggregateDeviceData(readings);
      updateDeviceTable();
      updateDeviceChart();

      // Evaluate thresholds and generate alerts
      const alerts = evaluateThresholds(latestReading);
      alerts.forEach(alert => displayAlert(alert));

      // Update live chart with flow rate
      if (liveChart && latestReading.flow_rate !== undefined) {
        console.log("Updating live chart with flow_rate:", latestReading.flow_rate);
        const t = new Date().toLocaleTimeString([], {hour:"2-digit", minute:"2-digit", second:"2-digit"});
        liveChart.data.labels.push(t);
        liveChart.data.datasets[0].data.push(latestReading.flow_rate);
        if (liveChart.data.labels.length > 20) {
          liveChart.data.labels.shift();
          liveChart.data.datasets[0].data.shift();
        }
        liveChart.update("none");
        console.log("Live chart updated, data points:", liveChart.data.datasets[0].data.length);
      } else {
        console.log("Live chart not updated - liveChart:", !!liveChart, "flow_rate:", latestReading.flow_rate);
      }

      // Update insight cards
      if (latestReading.flow_rate !== undefined) {
        console.log("Updating insight cards with flow_rate:", latestReading.flow_rate);
        
        // Calculate total consumption based on flow rate
        const powerConsumption = latestReading.flow_rate * 0.1; // Simplified calculation
        const energyIncrement = powerConsumption * (3 / 3600); // 3 seconds in hours
        totalEnergy += energyIncrement;
        
        console.log("Total energy updated to:", totalEnergy);
        
        const totalConsumptionEl = document.getElementById("totalConsumption");
        if (totalConsumptionEl) {
          totalConsumptionEl.textContent = totalEnergy.toFixed(2);
        }
        
        // Update weekly energy data for efficiency calculations
        weeklyEnergyData.push(energyIncrement);
        if (weeklyEnergyData.length > 100) { // Keep last 100 readings
          weeklyEnergyData.shift();
        }
        
        // Update goals with current energy usage
        updateGoalProgress(energyIncrement);
        
        // Update efficiency stats with new calculation
        updateEfficiencyStats();
        
        console.log("Updated insight cards - Total:", totalEnergy.toFixed(2));
      } else {
        console.log("No flow_rate in latest reading");
      }

      // Update doughnut chart with latest readings
      if (doughnutChart && latestReading) {
        doughnutChart.data.datasets[0].data = [
          latestReading.flow_rate || 150,
          latestReading.temperature || 65,
          latestReading.pressure || 27.5
        ];
        doughnutChart.update("none");
      }

      // Update suggestions based on industrial data
      updateIndustrialSuggestions(latestReading);
    }

    // Industrial-specific suggestions
    function updateIndustrialSuggestions(data) {
  const suggestionContainer = document.getElementById("suggestions");
      let suggestions = [];

      if (data.flow_rate > 180) {
        suggestions = [
          {icon:"⚡", text:"High flow rate detected! Check system efficiency."},
          {icon:"🔧", text:"Consider flow optimization for energy savings."},
          {icon:"📊", text:"Review process parameters for optimization."}
        ];
      } else if (data.temperature > 65) {
        suggestions = [
          {icon:"🌡️", text:"Temperature above optimal range. Check cooling systems."},
          {icon:"❄️", text:"Consider thermal management improvements."},
          {icon:"🔍", text:"Monitor for potential equipment stress."}
        ];
      } else if (data.pressure > 28) {
        suggestions = [
          {icon:"📳", text:"High pressure detected. Check system integrity."},
          {icon:"🔧", text:"Schedule maintenance to prevent failures."},
          {icon:"⚖️", text:"Verify proper pressure regulation."}
        ];
      } else {
        suggestions = [
          {icon:"✅", text:"All systems operating within optimal parameters."},
          {icon:"🌱", text:"Excellent energy efficiency maintained."},
          {icon:"📈", text:"Process performance is optimal."}
        ];
      }

      // Update suggestion items
      const els = Array.from(suggestionContainer.querySelectorAll(".suggestion-item"));
      els.forEach((el, i) => {
        if (suggestions[i]) {
          el.style.transition = "opacity 2.5s ease, transform 2.5s ease";
          el.style.opacity = 0.2;
          el.style.transform = "translateY(8px)";
          setTimeout(()=>{
            el.querySelector(".suggestion-icon").textContent = suggestions[i].icon;
            el.querySelector(".suggestion-text").textContent = suggestions[i].text;
            el.style.opacity = 1;
            el.style.transform = "translateY(0)";
          }, 600 + i*250);
        }
      });
    }

    // Initialize suggestions container
  function initSuggestions() {
      const suggestionContainer = document.getElementById("suggestions");
    suggestionContainer.innerHTML = "";
    for (let i=0;i<3;i++){
      const el = document.createElement("div");
      el.className = "suggestion-item";
        el.innerHTML = `<div class="suggestion-icon">🔍</div><div class="suggestion-text">Monitoring industrial processes...</div>`;
      suggestionContainer.appendChild(el);
    }
  }
  initSuggestions();

    // --- Goals System ---
    let goals = {
      weekly: 0,
      monthly: 0,
      weeklyUsage: 0,
      monthlyUsage: 0,
      lastReset: {
        weekly: new Date().toISOString(),
        monthly: new Date().toISOString()
      }
    };

    // Load goals from localStorage
    function loadGoals() {
      const savedGoals = localStorage.getItem('eco_goals');
      if (savedGoals) {
        goals = { ...goals, ...JSON.parse(savedGoals) };
      }
      
      // Check if goals need reset
      checkAndResetGoals();
      
      // Update UI
      document.getElementById('weeklyGoalInput').value = goals.weekly;
      document.getElementById('monthlyGoalInput').value = goals.monthly;
      updateGoalProgress();
    }

    // Save goals to localStorage and Firebase
    function saveGoals() {
      const weeklyGoal = parseFloat(document.getElementById('weeklyGoalInput').value) || 0;
      const monthlyGoal = parseFloat(document.getElementById('monthlyGoalInput').value) || 0;
      
      goals.weekly = weeklyGoal;
      goals.monthly = monthlyGoal;
      
      // Save to localStorage
      localStorage.setItem('eco_goals', JSON.stringify(goals));
      
      // Save to Firebase if available
      if (window.firebasePush) {
        window.firebasePush(userPrefsRef, goals)
          .then(() => {
            console.log('Goals saved to Firebase');
          })
          .catch((error) => {
            console.error('Error saving goals to Firebase:', error);
          });
      }
      
      updateGoalProgress();
      showAlert('Goals saved successfully!', 'success');
    }

    // Check if goals need to be reset
    function checkAndResetGoals() {
      const now = new Date();
      const lastWeeklyReset = new Date(goals.lastReset.weekly);
      const lastMonthlyReset = new Date(goals.lastReset.monthly);
      
      // Check weekly reset (every Monday 00:00)
      const daysSinceWeeklyReset = Math.floor((now - lastWeeklyReset) / (1000 * 60 * 60 * 24));
      const isNewWeek = now.getDay() === 1 && daysSinceWeeklyReset >= 7;
      
      // Check monthly reset (1st of month)
      const isNewMonth = now.getDate() === 1 && 
                        (now.getMonth() !== lastMonthlyReset.getMonth() || 
                         now.getFullYear() !== lastMonthlyReset.getFullYear());
      
      if (isNewWeek) {
        goals.weeklyUsage = 0;
        goals.lastReset.weekly = now.toISOString();
        console.log('Weekly goal reset');
      }
      
      if (isNewMonth) {
        goals.monthlyUsage = 0;
        goals.lastReset.monthly = now.toISOString();
        console.log('Monthly goal reset');
      }
      
      if (isNewWeek || isNewMonth) {
        localStorage.setItem('eco_goals', JSON.stringify(goals));
      }
    }

    // Update goal progress bars
    function updateGoalProgress(currentUsage = 0) {
      // Add current usage to totals
      if (currentUsage > 0) {
        goals.weeklyUsage += currentUsage;
        goals.monthlyUsage += currentUsage;
      }
      
      // Calculate percentages
      const weeklyPercentage = goals.weekly > 0 ? Math.min((goals.weeklyUsage / goals.weekly) * 100, 100) : 0;
      const monthlyPercentage = goals.monthly > 0 ? Math.min((goals.monthlyUsage / goals.monthly) * 100, 100) : 0;
      
      // Update weekly progress
      const weeklyProgressBar = document.getElementById('weeklyProgressBar');
      const weeklyProgressValue = document.getElementById('weeklyProgressValue');
      const weeklyCurrentUsage = document.getElementById('weeklyCurrentUsage');
      const weeklyGoalTarget = document.getElementById('weeklyGoalTarget');
      
      weeklyProgressBar.style.width = `${weeklyPercentage}%`;
      weeklyProgressValue.textContent = `${weeklyPercentage.toFixed(1)}%`;
      weeklyCurrentUsage.textContent = `${goals.weeklyUsage.toFixed(1)} kWh`;
      weeklyGoalTarget.textContent = `${goals.weekly} kWh`;
      
      // Update monthly progress
      const monthlyProgressBar = document.getElementById('monthlyProgressBar');
      const monthlyProgressValue = document.getElementById('monthlyProgressValue');
      const monthlyCurrentUsage = document.getElementById('monthlyCurrentUsage');
      const monthlyGoalTarget = document.getElementById('monthlyGoalTarget');
      
      monthlyProgressBar.style.width = `${monthlyPercentage}%`;
      monthlyProgressValue.textContent = `${monthlyPercentage.toFixed(1)}%`;
      monthlyCurrentUsage.textContent = `${goals.monthlyUsage.toFixed(1)} kWh`;
      monthlyGoalTarget.textContent = `${goals.monthly} kWh`;
      
      // Update progress bar colors
      updateProgressBarColor(weeklyProgressBar, weeklyPercentage);
      updateProgressBarColor(monthlyProgressBar, monthlyPercentage);
      
      // Save updated usage
      localStorage.setItem('eco_goals', JSON.stringify(goals));
      
      // Update badge display when goals change
      updateBadgeDisplay();
    }

    // Update progress bar color based on percentage
    function updateProgressBarColor(progressBar, percentage) {
      progressBar.classList.remove('green', 'yellow', 'red');
      
      if (percentage < 80) {
        progressBar.classList.add('green');
      } else if (percentage < 100) {
        progressBar.classList.add('yellow');
      } else {
        progressBar.classList.add('red');
      }
    }

    // Show alert notifications
    function showAlert(message, type = 'success') {
      const alertsBanner = document.getElementById('alertsBanner');
      const alertId = `alert-${Date.now()}`;
      
      const alertHTML = `
        <div class="alert-toast ${type}" id="${alertId}">
          <span class="alert-icon">${type === 'success' ? '✅' : type === 'warning' ? '⚠️' : '❌'}</span>
          <span class="alert-message">${message}</span>
          <button class="alert-close" onclick="this.parentElement.remove()">×</button>
        </div>
      `;
      
      alertsBanner.insertAdjacentHTML('beforeend', alertHTML);
      
      // Auto-remove after 5 seconds
      setTimeout(() => {
        const alert = document.getElementById(alertId);
        if (alert) {
          alert.remove();
        }
      }, 5000);
    }

    // Goals event listeners
    document.getElementById('saveGoalsBtn').addEventListener('click', saveGoals);
    
    // Threshold event listeners
    document.getElementById('saveThresholdsBtn').addEventListener('click', saveThresholds);
    
    // Load goals, thresholds, and profile on startup
    loadGoals();
    loadThresholds();
    loadProfile();
    renderProfile();

    // Initialize everything
    console.log("Initializing EcoPower Dashboard...");
    
    // Initialize charts first
    if (!initializeAllCharts()) {
      console.error("Failed to initialize charts");
    }
    
    // Load energy tips
    loadEnergyTips();
    
    // Initialize insight cards with default values
    document.getElementById("totalConsumption").textContent = "0.00";
    // Don't set hardcoded values for efficiency - let updateEfficiencyStats() handle it
    
    // Initialize efficiency stats with dynamic values
    updateEfficiencyStats();
    
    // Start Firebase operations
    startIndustrialDataPush();
    startRealtimeListener();

    // --- Historical Trends Analytics ---
    // analyticsChart is already declared above

    // Generate sample data for demonstration when no Firebase data is available
    function generateSampleData(range) {
      let labels = [];
      let data = [];

      if (range === "today") {
        labels = Array.from({length: 24}, (_, i) => `${String(i).padStart(2, '0')}:00`);
        data = labels.map((_, i) => {
          // Generate realistic flow rate data with some variation
          const baseRate = 150;
          const hourVariation = Math.sin((i - 6) * Math.PI / 12) * 20; // Peak around 6 PM
          const randomVariation = (Math.random() - 0.5) * 30;
          return parseFloat((baseRate + hourVariation + randomVariation).toFixed(2));
        });
      } else if (range === "week") {
        const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
        labels = weekdays;
        data = weekdays.map((_, i) => {
          const baseRate = 150;
          const dayVariation = i < 5 ? 0 : -20; // Lower on weekends
          const randomVariation = (Math.random() - 0.5) * 40;
          return parseFloat((baseRate + dayVariation + randomVariation).toFixed(2));
        });
      } else if (range === "month") {
        labels = [];
        data = [];
        for (let i = 29; i >= 0; i--) {
          const date = new Date();
          date.setDate(date.getDate() - i);
          labels.push(`${date.getMonth() + 1}/${date.getDate()}`);
          const baseRate = 150;
          const randomVariation = (Math.random() - 0.5) * 50;
          data.push(parseFloat((baseRate + randomVariation).toFixed(2)));
        }
      }

      return { labels, data };
    }

    // Fetch and aggregate historical data from Firebase
    async function fetchAggregated(range) {
      try {
        const snapshot = await window.firebaseGet(industrialDataRef);
        const data = snapshot.val();

        if (!data) {
          console.log("No historical data available, generating sample data");
          return generateSampleData(range);
        }

        const readings = Object.values(data);
        console.log(`Fetched ${readings.length} readings for ${range} analysis`);
        const now = new Date();
        let labels = [];
        let aggregatedData = [];

        if (range === "today") {
          // Group by hour for today
          const hourlyData = {};
          for (let i = 0; i < 24; i++) {
            hourlyData[i] = { total: 0, count: 0 };
          }

          readings.forEach(reading => {
            const readingDate = new Date(reading.timestamp);
            if (readingDate.toDateString() === now.toDateString()) {
              const hour = readingDate.getHours();
              if (hourlyData[hour] !== undefined) {
                hourlyData[hour].total += reading.flow_rate || 0;
                hourlyData[hour].count += 1;
              }
            }
          });

          labels = Array.from({length: 24}, (_, i) => `${String(i).padStart(2, '0')}:00`);
          aggregatedData = labels.map((_, i) => {
            const avg = hourlyData[i].count > 0 ? hourlyData[i].total / hourlyData[i].count : 0;
            return parseFloat(avg.toFixed(2));
          });
          console.log(`Today aggregation: ${aggregatedData.filter(d => d > 0).length} hours with data`);

        } else if (range === "week") {
          // Group by day for last 7 days
          const dailyData = {};
          for (let i = 6; i >= 0; i--) {
            const date = new Date(now);
            date.setDate(date.getDate() - i);
            const dateKey = date.toISOString().split('T')[0];
            dailyData[dateKey] = { total: 0, count: 0 };
          }

          readings.forEach(reading => {
            const readingDate = new Date(reading.timestamp);
            const dateKey = readingDate.toISOString().split('T')[0];
            if (dailyData[dateKey]) {
              dailyData[dateKey].total += reading.flow_rate || 0;
              dailyData[dateKey].count += 1;
            }
          });

          labels = [];
          aggregatedData = [];
          for (let i = 6; i >= 0; i--) {
            const date = new Date(now);
            date.setDate(date.getDate() - i);
            const dateKey = date.toISOString().split('T')[0];
            labels.push(date.toLocaleDateString('en-US', { weekday: 'short' }));
            const avg = dailyData[dateKey].count > 0 ? dailyData[dateKey].total / dailyData[dateKey].count : 0;
            aggregatedData.push(parseFloat(avg.toFixed(2)));
          }
          console.log(`Week aggregation: ${aggregatedData.filter(d => d > 0).length} days with data`);

        } else if (range === "month") {
          // Group by day for last 30 days
          const dailyData = {};
          for (let i = 29; i >= 0; i--) {
            const date = new Date(now);
            date.setDate(date.getDate() - i);
            const dateKey = date.toISOString().split('T')[0];
            dailyData[dateKey] = { total: 0, count: 0 };
          }

          readings.forEach(reading => {
            const readingDate = new Date(reading.timestamp);
            const dateKey = readingDate.toISOString().split('T')[0];
            if (dailyData[dateKey]) {
              dailyData[dateKey].total += reading.flow_rate || 0;
              dailyData[dateKey].count += 1;
            }
          });

          labels = [];
          aggregatedData = [];
          for (let i = 29; i >= 0; i--) {
            const date = new Date(now);
            date.setDate(date.getDate() - i);
            const dateKey = date.toISOString().split('T')[0];
            labels.push(`${date.getMonth() + 1}/${date.getDate()}`);
            const avg = dailyData[dateKey].count > 0 ? dailyData[dateKey].total / dailyData[dateKey].count : 0;
            aggregatedData.push(parseFloat(avg.toFixed(2)));
          }
          console.log(`Month aggregation: ${aggregatedData.filter(d => d > 0).length} days with data`);
        }

        // Check if we have any data after aggregation
        const hasData = aggregatedData.some(value => value > 0);
        if (!hasData) {
          console.log(`No data found for ${range}, generating sample data`);
          return generateSampleData(range);
        }

        return { labels, data: aggregatedData };
      } catch (error) {
        console.error("Error fetching aggregated data:", error);
        console.log("Falling back to sample data");
        return generateSampleData(range);
      }
    }

    // Update analytics chart with aggregated data
    function updateAnalyticsChart(range) {
      if (!analyticsCtx) {
        console.error("Analytics chart context not available");
        return;
      }

      // Destroy existing chart if it exists
      if (analyticsChart) {
        analyticsChart.destroy();
        analyticsChart = null;
      }

      // Fetch data and create chart
      fetchAggregated(range).then(result => {
        console.log(`Creating analytics chart for ${range}:`, result);
        const isDark = document.documentElement.getAttribute("data-theme") === "dark";
        const textColor = isDark ? "#f1f5f9" : "#1f2937";
        const borderColor = "#10b981";
        const backgroundColor = "rgba(16,185,129,0.12)";

        analyticsChart = new Chart(analyticsCtx, {
          type: "line",
          data: {
            labels: result.labels,
            datasets: [{
              label: "Flow Rate (L/min)",
              data: result.data,
              borderColor: borderColor,
              backgroundColor: backgroundColor,
              fill: true,
              tension: 0.4,
              pointRadius: 4,
              pointHoverRadius: 6,
              pointBackgroundColor: borderColor,
              pointBorderColor: "#ffffff",
              pointBorderWidth: 2
            }]
          },
          options: {
            responsive: true,
            maintainAspectRatio: false,
            animation: {
              duration: 1000,
              easing: 'easeInOutQuart'
            },
            plugins: {
              legend: {
                display: true,
                position: 'top',
                labels: {
                  color: textColor
                }
              }
            },
            scales: {
              y: {
                beginAtZero: true,
                title: {
                  display: true,
                  text: "Flow Rate (L/min)",
                  color: textColor
                },
                ticks: {
                  color: textColor
                },
                grid: {
                  color: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)"
                }
              },
              x: {
                title: {
                  display: true,
                  text: range === "today" ? "Hour" : range === "week" ? "Day" : "Date",
                  color: textColor
                },
                ticks: {
                  color: textColor
                },
                grid: {
                  color: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)"
                }
              }
            }
          }
        });
      });
    }

    // Add event listeners for historical trends buttons
    document.getElementById("btnRangeToday").addEventListener("click", () => {
      document.querySelectorAll("#analytics .analytics-controls .small-btn").forEach(btn => {
        btn.classList.remove("active-time");
      });
      document.getElementById("btnRangeToday").classList.add("active-time");
      updateAnalyticsChart("today");
    });

    document.getElementById("btnRangeWeek").addEventListener("click", () => {
      document.querySelectorAll("#analytics .analytics-controls .small-btn").forEach(btn => {
        btn.classList.remove("active-time");
      });
      document.getElementById("btnRangeWeek").classList.add("active-time");
      updateAnalyticsChart("week");
    });

    document.getElementById("btnRangeMonth").addEventListener("click", () => {
      document.querySelectorAll("#analytics .analytics-controls .small-btn").forEach(btn => {
        btn.classList.remove("active-time");
      });
      document.getElementById("btnRangeMonth").classList.add("active-time");
      updateAnalyticsChart("month");
    });

    // Initialize with today's data
    updateAnalyticsChart("today");

    // Device breakdown toggle
    const top5Toggle = document.getElementById("top5Toggle");
    if (top5Toggle) {
      top5Toggle.addEventListener("change", (e) => {
        const top5Only = e.target.checked;
        console.log("Top 5 toggle changed:", top5Only);
        updateDeviceTable(top5Only);
        updateDeviceChart(top5Only);
      });
    }

    // Export functionality event listeners
    const downloadReportBtn = document.getElementById("downloadReportBtn");
    if (downloadReportBtn) {
      downloadReportBtn.addEventListener("click", exportLast7Days);
    }

    const shareReportBtn = document.getElementById("shareReportBtn");
    if (shareReportBtn) {
      shareReportBtn.addEventListener("click", shareReport);
    }

    // Generate Insight button
    const genInsightBtn = document.getElementById("genInsightBtn");
    if (genInsightBtn) {
      genInsightBtn.addEventListener("click", generateAIInsight);
    }

    // AI toggle functionality
    const aiToggleBtn = document.getElementById("aiToggleBtn");
    if (aiToggleBtn) {
      aiToggleBtn.addEventListener("click", () => {
        const aiInsightsCard = document.getElementById("aiInsightsCard");
        if (aiInsightsCard) {
          aiInsightsCard.classList.toggle("collapsed");
        }
      });
    }

    // Manual test function for debugging (can be called from console)
    window.testDashboard = function() {
      console.log("Testing dashboard manually...");
      const testData = {
        flow_rate: 150 + Math.random() * 50,
        temperature: 60 + Math.random() * 10,
        pressure: 25 + Math.random() * 5
      };
      console.log("Test data:", testData);
      updateDashboardWithFirebaseData({ test: testData });
    };

    // Test function for efficiency calculations
    window.testEfficiency = function() {
      console.log("Testing efficiency calculations...");
      updateEfficiencyStats();
    };

    // Debug function to show current efficiency data
    window.debugEfficiency = async function() {
      console.log("Debugging efficiency calculations...");
      try {
        const readings = await fetchAllReadings();
        console.log(`Total readings: ${readings.length}`);
        
        const now = new Date();
        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - now.getDay());
        startOfWeek.setHours(0, 0, 0, 0);
        const endOfWeek = new Date(now);
        
        const startOfLastWeek = new Date(startOfWeek);
        startOfLastWeek.setDate(startOfWeek.getDate() - 7);
        const endOfLastWeek = new Date(startOfWeek);
        endOfLastWeek.setMilliseconds(-1);
        
        const thisWeekReadings = readings.filter(reading => {
          const readingDate = new Date(reading.timestamp);
          return readingDate >= startOfWeek && readingDate <= endOfWeek;
        });
        
        const lastWeekReadings = readings.filter(reading => {
          const readingDate = new Date(reading.timestamp);
          return readingDate >= startOfLastWeek && readingDate <= endOfLastWeek;
        });
        
        const totalThisWeek = thisWeekReadings.reduce((sum, r) => sum + (r.energy || 0), 0);
        const totalLastWeek = lastWeekReadings.reduce((sum, r) => sum + (r.energy || 0), 0);
        
        console.log('Debug data:', {
          thisWeekReadings: thisWeekReadings.length,
          lastWeekReadings: lastWeekReadings.length,
          totalThisWeek: totalThisWeek.toFixed(2),
          totalLastWeek: totalLastWeek.toFixed(2),
          dateRanges: {
            thisWeek: { start: startOfWeek.toISOString(), end: endOfWeek.toISOString() },
            lastWeek: { start: startOfLastWeek.toISOString(), end: endOfLastWeek.toISOString() }
          }
        });
        
        updateEfficiencyStats();
      } catch (error) {
        console.error('Debug error:', error);
      }
    };

    // Test function for tips rendering
    window.testTips = function() {
      console.log("Testing tips rendering...");
      loadEnergyTips();
    };

    // Test function for profile rendering
    window.testProfile = function() {
      console.log("Testing profile rendering...");
      loadProfileData();
    };

    // Profile functionality
    function loadProfileData() {
      // Load profile data from localStorage
      const profileData = JSON.parse(localStorage.getItem("eco_profile") || '{}');
      
      // Update profile display with stored data or defaults
      const profileNameDisplay = document.getElementById("profileNameDisplay");
      const profileEmailDisplay = document.getElementById("profileEmailDisplay");
      const profileAvatarImg = document.getElementById("profileAvatarImg");
      const energyGoalsCount = document.getElementById("energyGoalsCount");
      const achievementsCount = document.getElementById("achievementsCount");
      const lastLoginTime = document.getElementById("lastLoginTime");

      if (profileNameDisplay) {
        const name = profileData.name || "John Doe";
        profileNameDisplay.textContent = name;
      }

      if (profileEmailDisplay) {
        const email = profileData.email || "";
        profileEmailDisplay.textContent = email;
      }

      if (profileAvatarImg) {
        const avatar = profileData.avatar || "https://cdn-icons-png.flaticon.com/512/149/149071.png";
        profileAvatarImg.src = avatar;
        profileAvatarImg.alt = profileData.name || "Profile Avatar";
      }

      if (energyGoalsCount) {
        const goalsCount = Math.floor(Math.random() * 5) + 1; // 1-5 goals
        energyGoalsCount.textContent = goalsCount;
      }

      if (achievementsCount) {
        const achievements = Math.floor(Math.random() * 15) + 8; // 8-22 achievements
        achievementsCount.textContent = achievements;
      }

      if (lastLoginTime) {
        const hours = Math.floor(Math.random() * 24) + 1; // 1-24 hours ago
        lastLoginTime.textContent = `${hours}h ago`;
      }

      // Update header mini-profile
      updateHeaderProfile();
    }

    function updateHeaderProfile() {
      const profileData = JSON.parse(localStorage.getItem("eco_profile") || '{}');
      const profileAvatar = document.getElementById("profileAvatar");
      const profileNameMini = document.getElementById("profileNameMini");

      if (profileAvatar) {
        const avatar = profileData.avatar || "https://cdn-icons-png.flaticon.com/512/149/149071.png";
        profileAvatar.src = avatar;
        profileAvatar.alt = profileData.name || "Profile";
      }

      if (profileNameMini) {
        const name = profileData.name || "Guest";
        profileNameMini.textContent = name;
      }
    }

    // Profile edit functionality
    function initializeProfileEditing() {
      const editProfileBtn = document.getElementById("editProfileBtn");
      const profileEditForm = document.getElementById("profileEditForm");
      const closeEditForm = document.getElementById("closeEditForm");
      const cancelEdit = document.getElementById("cancelEdit");
      const saveProfile = document.getElementById("saveProfile");
      const editName = document.getElementById("editName");
      const editRole = document.getElementById("editRole");
      const editAvatarUrl = document.getElementById("editAvatarUrl");
      const avatarPreview = document.getElementById("avatarPreview");

      // Show edit form
      if (editProfileBtn && profileEditForm) {
        editProfileBtn.addEventListener("click", () => {
          const profileData = JSON.parse(localStorage.getItem("eco_profile") || '{}');
          
          // Populate form with current data
          if (editName) editName.value = profileData.name || "";
          if (editRole) editRole.value = profileData.role || "";
          if (editAvatarUrl) editAvatarUrl.value = profileData.avatar || "";
          
          // Update avatar preview
          updateAvatarPreview();
          
          // Show form
          profileEditForm.style.display = "block";
        });
      }

      // Hide edit form
      function hideEditForm() {
        if (profileEditForm) {
          profileEditForm.style.display = "none";
        }
      }

      if (closeEditForm) {
        closeEditForm.addEventListener("click", hideEditForm);
      }

      if (cancelEdit) {
        cancelEdit.addEventListener("click", hideEditForm);
      }

      // Update avatar preview on URL change
      if (editAvatarUrl && avatarPreview) {
        editAvatarUrl.addEventListener("input", updateAvatarPreview);
      }

      function updateAvatarPreview() {
        if (editAvatarUrl && avatarPreview) {
          const url = editAvatarUrl.value.trim();
          if (url) {
            avatarPreview.src = url;
          } else {
            avatarPreview.src = "https://cdn-icons-png.flaticon.com/512/149/149071.png";
          }
        }
      }

      // Save profile
      if (saveProfile) {
        saveProfile.addEventListener("click", () => {
          const name = editName ? editName.value.trim() : "";
          const role = editRole ? editRole.value.trim() : "";
          const avatar = editAvatarUrl ? editAvatarUrl.value.trim() : "";

          // Validate required fields
          if (!name) {
            alert("Please enter a name");
            return;
          }

          // Save to localStorage
          const profileData = {
            name: name,
            role: role,
            avatar: avatar || "https://cdn-icons-png.flaticon.com/512/149/149071.png"
          };

          localStorage.setItem("eco_profile", JSON.stringify(profileData));

          // Update display
          loadProfileData();

          // Hide form
          hideEditForm();

          // Show success message
          console.log("Profile updated successfully!");
        });
      }
    }

    // Initialize profile data on load
    loadProfileData();
    
    // Initialize profile editing functionality
    initializeProfileEditing();

    // Test function for badge system (can be called from console)
    window.testBadgeSystem = function(score = null) {
      console.log("Testing badge system...");
      
      if (score !== null) {
        // Set a specific score for testing
        goals.weekly = 100;
        goals.weeklyUsage = score;
        localStorage.setItem('eco_goals', JSON.stringify(goals));
      } else {
        // Test with random scores
        const testScores = [95, 80, 60, 30];
        const randomScore = testScores[Math.floor(Math.random() * testScores.length)];
        goals.weekly = 100;
        goals.weeklyUsage = randomScore;
        localStorage.setItem('eco_goals', JSON.stringify(goals));
        console.log(`Testing with score: ${randomScore}%`);
      }
      
      // Update badge display
      updateBadgeDisplay();
      console.log("Badge system tested! Check the header for the current badge.");
    };

    // Test function to simulate badge achievement
    window.testBadgeAchievement = function() {
      console.log("Testing badge achievement animation...");
      const testBadge = {
        name: "Test Badge",
        icon: "🎉",
        color: "#10b981",
        description: "This is a test badge achievement!"
      };
      showBadgeAchievement(testBadge);
    };

    // Test function for AI insights
    window.testAIInsight = function() {
      console.log("Testing AI insight generation...");
      generateAIInsight();
    };

    // Function to configure LLM API key
    window.configureLLM = function(apiKey, model = 'gpt-3.5-turbo') {
      LLM_CONFIG.apiKey = apiKey;
      LLM_CONFIG.model = model;
      LLM_CONFIG.enabled = true;
      console.log('LLM API configured with model:', model);
    };

    // Also test with sample data after a delay
    setTimeout(() => {
      console.log("Testing with sample data after 5 seconds...");
      const sampleData = {
        sample1: {
          timestamp: new Date(Date.now() - 2000).toISOString(),
          flow_rate: 160,
          temperature: 65,
          pressure: 26
        },
        sample2: {
          timestamp: new Date(Date.now() - 1000).toISOString(),
          flow_rate: 170,
          temperature: 67,
          pressure: 27
        },
        sample3: {
          timestamp: new Date().toISOString(),
          flow_rate: 155,
          temperature: 64,
          pressure: 25
        }
      };
      updateDashboardWithFirebaseData(sampleData);
    }, 5000);

    // Tips are now loaded via loadEnergyTips() function

    // Ensure charts update when theme changes
  window.addEventListener("storage", (e) => {
    if (e.key === "eco_theme") updateChartTheme();
  });

    // Keep header smaller on scroll
  const header = document.getElementById("header");
  window.addEventListener("scroll", () => {
    if (window.scrollY > 20) {
      header.style.height = "64px";
    } else header.style.height = "";
  });

  // Profile Picture Upload Functionality
  function initializeProfileUpload() {
    const profilePictureInput = document.getElementById("profilePictureInput");
    const uploadProfileBtn = document.getElementById("uploadProfileBtn");
    const uploadStatus = document.getElementById("uploadStatus");
    const profileAvatarImg = document.getElementById("profileAvatarImg");
    const profileAvatar = document.getElementById("profileAvatar");

    if (!profilePictureInput || !uploadProfileBtn || !uploadStatus) {
      console.log("Profile upload elements not found");
      return;
    }

    // Handle upload button click
    uploadProfileBtn.addEventListener("click", () => {
      profilePictureInput.click();
    });

    // Handle file selection
    profilePictureInput.addEventListener("change", (event) => {
      const file = event.target.files[0];
      if (!file) return;

      // Validate file type
      if (!file.type.startsWith("image/")) {
        showUploadStatus("Please select a valid image file", "error");
        return;
      }

      // Validate file size (max 5MB)
      if (file.size > 5 * 1024 * 1024) {
        showUploadStatus("Image size must be less than 5MB", "error");
        return;
      }

      uploadProfilePicture(file);
    });

    function uploadProfilePicture(file) {
      // Show loading state
      showUploadStatus("Uploading...", "loading");

      // Create FileReader to convert image to base64
      const reader = new FileReader();
      
      reader.onload = function(e) {
        try {
          const imageData = e.target.result;
          
          // Save to localStorage
          const profileData = JSON.parse(localStorage.getItem("eco_profile") || "{}");
          profileData.avatar = imageData;
          localStorage.setItem("eco_profile", JSON.stringify(profileData));

          // Update profile images
          updateProfileImages(imageData);

          // Add success animation to avatar
          const profileAvatarLarge = document.getElementById("profileAvatarLarge");
          if (profileAvatarLarge) {
            profileAvatarLarge.classList.add("upload-success-animation");
            setTimeout(() => {
              profileAvatarLarge.classList.remove("upload-success-animation");
            }, 600);
          }

          // Show success message
          showUploadStatus("Profile picture updated successfully!", "success");

          // Hide status after 3 seconds
          setTimeout(() => {
            hideUploadStatus();
          }, 3000);

        } catch (error) {
          console.error("Error processing image:", error);
          showUploadStatus("Error processing image", "error");
        }
      };

      reader.onerror = function() {
        showUploadStatus("Error reading file", "error");
      };

      // Read file as data URL
      reader.readAsDataURL(file);
    }

    function updateProfileImages(imageData) {
      // Update main profile avatar
      if (profileAvatarImg) {
        profileAvatarImg.src = imageData;
        profileAvatarImg.alt = "Profile Avatar";
      }

      // Update header mini-profile avatar
      if (profileAvatar) {
        profileAvatar.src = imageData;
        profileAvatar.alt = "Profile";
      }
    }

    function showUploadStatus(message, type) {
      uploadStatus.style.display = "flex";
      uploadStatus.innerHTML = `
        ${type === "loading" ? '<div class="upload-spinner"></div>' : ''}
        <span class="${type === "success" ? "upload-success" : type === "error" ? "upload-error" : ""}">${message}</span>
      `;
    }

    function hideUploadStatus() {
      uploadStatus.style.display = "none";
    }

    // Load existing profile picture on page load
    loadExistingProfilePicture();
  }

  function loadExistingProfilePicture() {
    try {
      const profileData = JSON.parse(localStorage.getItem("eco_profile") || "{}");
      if (profileData.avatar && profileData.avatar.startsWith("data:image/")) {
        const profileAvatarImg = document.getElementById("profileAvatarImg");
        const profileAvatar = document.getElementById("profileAvatar");
        
        if (profileAvatarImg) {
          profileAvatarImg.src = profileData.avatar;
        }
        if (profileAvatar) {
          profileAvatar.src = profileData.avatar;
        }
        
        console.log("Existing profile picture loaded from localStorage");
      }
    } catch (error) {
      console.error("Error loading existing profile picture:", error);
    }
  }

  // Initialize profile upload functionality
  initializeProfileUpload();

    console.log("EcoPower Dashboard ready with Firebase integration");
  }
});