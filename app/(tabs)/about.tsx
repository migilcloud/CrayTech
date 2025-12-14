import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useTheme } from '../../utils/ThemeContext';

export default function AboutPage() {
  const { isDarkMode } = useTheme();

  const textColor = isDarkMode ? '#ddd' : '#444';
  const subColor = isDarkMode ? '#aaa' : '#666';
  const cardColor = isDarkMode ? '#2c2c2c' : '#fff';
  const bgColor = isDarkMode ? '#1e1e1e' : '#ff894b';

  return (
    <View style={[styles.container, { backgroundColor: bgColor }]}>
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <View style={[styles.card, { backgroundColor: cardColor }]}>
          {/* Header */}
          <Text style={[styles.title, { color: '#FF6347' }]}>📄 About CrayTech</Text>
          <Text style={[styles.paragraph, { color: textColor }]}>
            CrayTech is a smart aquaculture mobile application for San Gregorio Crayfish Farm. 
            It helps monitor and control pond conditions in real-time using IoT technology.
          </Text>
          <Text style={[styles.paragraph, { color: textColor }]}>
            It automates feeding, drainage, water quality, and lighting to reduce manual work 
            and enhance crayfish welfare.
          </Text>

          {/* Mission */}
          <View style={styles.sectionDivider} />
          <Text style={[styles.subheader, { color: '#FF6347' }]}>🎯 Our Mission</Text>
          <Text style={[styles.paragraph, { color: textColor }]}>
            To empower local farmers with smart, affordable aquaculture tools.
          </Text>

          {/* Features */}
          <View style={styles.sectionDivider} />
          <Text style={[styles.subheader, { color: '#FF6347' }]}>🔧 Key Features</Text>
          <View style={styles.listContainer}>
            <Text style={[styles.list, { color: textColor }]}>• Real-time water quality monitoring</Text>
            <Text style={[styles.list, { color: textColor }]}>• Automated feeding system</Text>
            <Text style={[styles.list, { color: textColor }]}>• Auto drainage and refilling</Text>
            <Text style={[styles.list, { color: textColor }]}>• Solution dispensing for pH and ammonia</Text>
            <Text style={[styles.list, { color: textColor }]}>• Monthly scheduled water changes</Text>
            <Text style={[styles.list, { color: textColor }]}>• Artificial lighting to reduce cannibalism</Text>
            <Text style={[styles.list, { color: textColor }]}>• Firebase integration for data sync</Text>
          </View>

          {/* Project Info */}
          <View style={styles.sectionDivider} />
          <Text style={[styles.subheader, { color: '#FF6347' }]}>📍 Project Info</Text>
          <Text style={[styles.paragraph, { color: textColor }]}>
            <Text style={styles.bold}>Title:</Text> CrayTech: A Smart IoT Aquaculture System for Monitoring, Feeding, and Water Control at San Gregorio Crayfish Farm
          </Text>
          <Text style={[styles.paragraph, { color: textColor }]}>
            <Text style={styles.bold}>Developed By:</Text> CSTC IT Researchers
          </Text>
          <Text style={[styles.paragraph, { color: textColor }]}>
            <Text style={styles.bold}>Year:</Text> 2025
          </Text>

          {/* Why Crayfish */}
          <View style={styles.sectionDivider} />
          <Text style={[styles.subheader, { color: '#FF6347' }]}>🔗 Why Crayfish?</Text>
          <Text style={[styles.paragraph, { color: textColor }]}>
            Australian Red Claw Crayfish require stable water conditions. 
            CrayTech automates their care to improve yield and reduce stress.
          </Text>

          {/* Acknowledgment */}
          <View style={styles.sectionDivider} />
          <Text style={[styles.subheader, { color: '#FF6347' }]}>🤝 Acknowledgment</Text>
          <Text style={[styles.paragraph, { color: textColor }]}>
            Thanks to San Gregorio, academic mentors, and contributors who supported this project.
          </Text>

          {/* Footer */}
          <View style={styles.footerLine} />
          <Text style={[styles.footer, { color: subColor }]}>
            © 2025 CrayTech IoT System — Smart Aquaculture for Sustainable Farming.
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
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  subheader: {
    fontSize: 17,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 4,
  },
  paragraph: {
    fontSize: 14,
    lineHeight: 22,
    marginTop: 4,
  },
  listContainer: {
    marginTop: 6,
    paddingLeft: 4,
  },
  list: {
    fontSize: 14,
    marginTop: 4,
    lineHeight: 21,
  },
  sectionDivider: {
    marginVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(255,99,71,0.3)',
  },
  footerLine: {
    marginTop: 20,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: 'rgba(255,99,71,0.3)',
  },
  footer: {
    marginTop: 12,
    fontSize: 12,
    textAlign: 'center',
  },
  bold: { fontWeight: '600' },
});
