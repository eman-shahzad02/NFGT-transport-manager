import React from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../contexts/ThemeContext';

interface ScreenContainerProps {
  children: React.ReactNode;
  scrollable?: boolean;
  style?: any;
}

const ScreenContainer: React.FC<ScreenContainerProps> = ({ 
  children, 
  scrollable = true, 
  style 
}) => {
  const { colors } = useTheme();

  const Content = scrollable ? ScrollView : View;

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: colors.background }]}>
      <Content 
        style={[styles.content, style]}
        contentContainerStyle={scrollable ? styles.scrollContent : undefined}
        showsVerticalScrollIndicator={false}
      >
        {children}
      </Content>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
});

export default ScreenContainer;