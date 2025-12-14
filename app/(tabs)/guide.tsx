import React from 'react';
import { View, Text, StyleSheet, ScrollView, Linking } from 'react-native';
import { useTheme } from '../../utils/ThemeContext';

export default function GuidePage() {
  const { isDarkMode } = useTheme();

  const textColor = isDarkMode ? '#ddd' : '#444';
  const subColor = isDarkMode ? '#aaa' : '#666';

  // Contact links
  const handleEmailPress = () => {
    Linking.openURL('mailto:craytech.support@gmail.com');
  };

  const handlePhonePress = () => {
    Linking.openURL('tel:+639123456789');
  };

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: isDarkMode ? '#1e1e1e' : '#ff894b' },
      ]}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <View
          style={[
            styles.card,
            { backgroundColor: isDarkMode ? '#2c2c2c' : '#fff' },
          ]}
        >
          {/* Header */}
          <Text style={[styles.title, { color: '#FF6347' }]}>
            📘 CrayTech User Guide
          </Text>
          <Text style={[styles.subtitle, { color: subColor }]}>
            A complete guide to using the IoT-Based Smart Aquaculture System for
            San Gregorio Crayfish Farm.
          </Text>

          {/* Getting Started */}
          <Text style={[styles.section, { color: '#FF6347' }]}>
            🔐 Getting Started
          </Text>
          <Text style={[styles.text, { color: textColor }]}>
            1. Log in using your registered{' '}
            <Text style={styles.bold}>email</Text> or{' '}
            <Text style={styles.bold}>phone number</Text> and password. {'\n'}
            2. New users can sign up and verify their email to activate their
            account. {'\n'}
            3. Once logged in, you’ll see your{' '}
            <Text style={styles.bold}>Dashboard</Text>, showing live pond data
            and quick actions.
          </Text>

          {/* Dashboard */}
          <Text style={[styles.section, { color: '#FF6347' }]}>
            📊 Dashboard Overview
          </Text>
          <Text style={[styles.text, { color: textColor }]}>
            The dashboard displays real-time sensor readings from your ponds:
          </Text>
          <View style={styles.list}>
            <Text style={[styles.bullet, { color: textColor }]}>
              🌡 <Text style={styles.bold}>Temperature:</Text> Ideal range =
              24–32 °C. {'\n'}Outside this range, water-change pumps activate
              automatically.
            </Text>
            <Text style={[styles.bullet, { color: textColor }]}>
              ⚖️ <Text style={styles.bold}>pH Level:</Text> Safe range = 6.5–8.0.
              {'\n'}When too low or high, the system sprays corrective pH
              Up/Down solution.
            </Text>
            <Text style={[styles.bullet, { color: textColor }]}>
              💧 <Text style={styles.bold}>Ammonia:</Text> Safe range = 0–0.50
              ppm. {'\n'}If it rises, ESP2 dispenses nitrifying solution and
              logs the event.
            </Text>
          </View>
          <Text style={[styles.tip, { color: subColor }]}>
            💡 Tip: Tap any pond to view detailed reports and control options.
          </Text>

          {/* Automation */}
          <Text style={[styles.section, { color: '#FF6347' }]}>
            ⚙️ Automation & Controls
          </Text>
          <Text style={[styles.text, { color: textColor }]}>
            CrayTech automates critical aquaculture operations to keep your
            crayfish healthy:
          </Text>
          <View style={styles.list}>
            <Text style={[styles.bullet, { color: textColor }]}>
              🍽 <Text style={styles.bold}>Feeding:</Text> Automatic or manual.
              The servo–stepper mechanism dispenses feed based on age/stage. You
              can trigger manual feeding anytime from the app.
            </Text>
            <Text style={[styles.bullet, { color: textColor }]}>
              🚰 <Text style={styles.bold}>Water Change:</Text> Drains and
              refills water when temperature or ammonia exceeds safe limits, or
              during the scheduled monthly cycle.
            </Text>
            <Text style={[styles.bullet, { color: textColor }]}>
              🧪 <Text style={styles.bold}>Solution Dosing:</Text> Sprays pH Up,
              pH Down, or ammonia-control solution depending on sensor readings.
            </Text>
            <Text style={[styles.bullet, { color: textColor }]}>
              💡 <Text style={styles.bold}>Lighting:</Text> Provides dim
              night-light to reduce stress and cannibalism. Automatically
              adjusts at night.
            </Text>
          </View>

          {/* Scheduling */}
          <Text style={[styles.section, { color: '#FF6347' }]}>📅 Scheduling</Text>
          <Text style={[styles.text, { color: textColor }]}>
            Schedule tasks to match your farm’s needs:
          </Text>
          <View style={styles.list}>
            <Text style={[styles.bullet, { color: textColor }]}>
              🕒 <Text style={styles.bold}>Feeding Schedule:</Text> Set two
              feeding times per day. The app sends them to the ESP2 controller.
            </Text>
            <Text style={[styles.bullet, { color: textColor }]}>
              🔄 <Text style={styles.bold}>Monthly Water Change:</Text>{' '}
              Automatically drains and refills ponds every 30 days after
              stocking date.
            </Text>
          </View>

          {/* Logs & Reports */}
          <Text style={[styles.section, { color: '#FF6347' }]}>
            📈 Logs & Reports
          </Text>
          <Text style={[styles.text, { color: textColor }]}>
            All important actions are logged automatically:
          </Text>
          <View style={styles.list}>
            <Text style={[styles.bullet, { color: textColor }]}>
              📜 View notification logs such as feedings, solution sprays, water
              changes, and sensor alerts.
            </Text>
            <Text style={[styles.bullet, { color: textColor }]}>
              📅 Access reports with daily, weekly, and monthly graphs showing
              pH, ammonia, and temperature trends.
            </Text>
            <Text style={[styles.bullet, { color: textColor }]}>
              🧠 Use reports to plan feed ratios and monitor water-quality
              stability over time.
            </Text>
          </View>

          {/* Notifications */}
          <Text style={[styles.section, { color: '#FF6347' }]}>
            🔔 Notifications & Alerts
          </Text>
          <Text style={[styles.text, { color: textColor }]}>
            Get real-time alerts for:
          </Text>
          <View style={styles.list}>
            <Text style={[styles.bullet, { color: textColor }]}>
              ❗ pH or ammonia levels out of range.
            </Text>
            <Text style={[styles.bullet, { color: textColor }]}>
              ⚠️ Temperature above 32 °C or below 24 °C.
            </Text>
            <Text style={[styles.bullet, { color: textColor }]}>
              ✅ Feeding and Water-Change completion confirmations.
            </Text>
          </View>
          <Text style={[styles.tip, { color: subColor }]}>
            All notifications appear under the Notifications tab and are stored
            in Firebase Realtime Database as event logs.
          </Text>

          {/* Account Settings */}
          <Text style={[styles.section, { color: '#FF6347' }]}>
            👤 Account & Settings
          </Text>
          <View style={styles.list}>
            <Text style={[styles.bullet, { color: textColor }]}>
              ✏️ Update your name, email (with verification), phone (with OTP),
              or password anytime.
            </Text>
            <Text style={[styles.bullet, { color: textColor }]}>
              🌙 Toggle Dark Mode for a comfortable viewing experience at night.
            </Text>
            <Text style={[styles.bullet, { color: textColor }]}>
              🚪 Log out securely from the app to protect your account.
            </Text>
          </View>

          {/* Safety Section */}
          <Text style={[styles.section, { color: '#FF6347' }]}>
            🧭 Crayfish Health and Safety Guide
          </Text>
          <Text style={[styles.text, { color: textColor }]}>
            Maintaining stable water quality is vital for crayfish growth and
            survival:
          </Text>
          <View style={styles.safeBox}>
            <Text
              style={[
                styles.safeTitle,
                { color: isDarkMode ? '#fff' : '#FF6347' },
              ]}
            >
              🧪 Safe Water Quality Ranges
            </Text>
            <Text style={[styles.safeItem, { color: textColor }]}>
              🌡 Temperature: 24 °C – 32 °C (ideal 28 °C)
            </Text>
            <Text style={[styles.safeItem, { color: textColor }]}>
              ⚖️ pH Level: 6.5 – 8.0 (stable 7.2 preferred)
            </Text>
            <Text style={[styles.safeItem, { color: textColor }]}>
              💧 Ammonia (NH₃): 0.00 – 0.25 ppm (max 0.50 ppm)
            </Text>
          </View>
          <Text style={[styles.text, { color: textColor }]}>
            If values exceed these limits, CrayTech automatically triggers
            corrective actions such as solution dosing or water change. {'\n'}
            Manual override is also available for emergencies.
          </Text>

          {/* Support */}
          <Text style={[styles.section, { color: '#FF6347' }]}>
            🛟 Support & Troubleshooting
          </Text>
          <Text style={[styles.text, { color: textColor }]}>
            • Ensure your Wi-Fi connection is stable for data syncing. {'\n'}
            • ESP devices must remain powered to send telemetry to Firebase.
            {'\n'}
            • Contact the CrayTech team for hardware replacement or app
            assistance.
          </Text>

          {/* 📬 Contact Information */}
          <Text style={[styles.section, { color: '#FF6347' }]}>
            📬 Contact Information
          </Text>
          <Text style={[styles.text, { color: textColor }]}>
            For inquiries or technical support, reach us at:
          </Text>
          <Text
            style={[styles.contactLink, { color: '#FF6347' }]}
            onPress={handleEmailPress}
          >
            ✉️ craytech@gmail.com
          </Text>
          <Text
            style={[styles.contactLink, { color: '#FF6347' }]}
            onPress={handlePhonePress}
          >
            📞 +63 915 169 6591
          </Text>

          {/* Footer */}
          <Text style={[styles.footer, { color: subColor }]}>
            © 2025 CrayTech IoT System – Smart Aquaculture for Sustainable
            Farming.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContainer: { padding: 20, paddingBottom: 120 },
  card: {
    borderRadius: 18,
    padding: 20,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
  },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: 6 },
  subtitle: { fontSize: 14, marginBottom: 16, lineHeight: 20 },
  section: { fontSize: 17, fontWeight: 'bold', marginTop: 20, marginBottom: 4 },
  text: { fontSize: 14, lineHeight: 21 },
  list: { marginTop: 8 },
  bullet: { fontSize: 14, marginTop: 6, lineHeight: 21 },
  tip: { fontSize: 13, fontStyle: 'italic', marginTop: 6 },
  bold: { fontWeight: '600' },
  safeBox: {
    marginTop: 10,
    marginBottom: 10,
    borderRadius: 12,
    padding: 10,
    backgroundColor: 'rgba(255,99,71,0.1)',
  },
  safeTitle: { fontWeight: 'bold', marginBottom: 6, fontSize: 15 },
  safeItem: { fontSize: 14, marginTop: 3, lineHeight: 20 },
  contactLink: {
    fontSize: 15,
    marginTop: 5,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  footer: { marginTop: 30, fontSize: 12, textAlign: 'center' },
});
