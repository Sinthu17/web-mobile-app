import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { collection, query, where, getDocs } from "firebase/firestore";
import { db } from "../constants/firebase";
import { useRouter } from "expo-router";

export default function LoginScreen() {
  const [empId, setEmpId] = useState("");
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);

  const router = useRouter();

  const handleLogin = async () => {
    if (!empId.trim() || !code.trim()) {
      Alert.alert("Missing fields", "Please enter Employee ID and Code.");
      return;
    }

    setLoading(true);

    try {
      const employeesCol = collection(db, "employees");
      const q = query(employeesCol, where("employeeId", "==", empId.trim()));
      const snap = await getDocs(q);

      if (snap.empty) {
        Alert.alert("Not found", "Employee record not found in Firebase.");
        return;
      }

      const empDoc = snap.docs[0];
      const data = empDoc.data();

      if (String(data.loginCode) !== String(code).trim()) {
        Alert.alert("Invalid code", "The code you entered is incorrect.");
        return;
      }

      await AsyncStorage.setItem("EMP_ID", data.employeeId);
      await AsyncStorage.setItem("EMP_DOC_ID", empDoc.id);

      router.replace("/dashboard");
    } catch (err) {
      console.error(err);
      Alert.alert("Error", "Something went wrong. Check console.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.container}
    >
      <View style={styles.card}>
        <Text style={styles.title}>Employee Login</Text>

        <TextInput
          value={empId}
          onChangeText={setEmpId}
          placeholder="Employee ID"
          placeholderTextColor="#888"
          style={styles.input}
          autoCapitalize="none"
        />

        <TextInput
          value={code}
          onChangeText={setCode}
          placeholder="Login Code"
          placeholderTextColor="#888"
          style={styles.input}
          keyboardType="numeric"
        />

        <TouchableOpacity style={styles.loginBtn} onPress={handleLogin} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.loginText}>Login</Text>
          )}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F0F4F8",
    justifyContent: "center",
    padding: 20,
  },
  card: {
    backgroundColor: "#fff",
    padding: 24,
    borderRadius: 16,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 5,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    marginBottom: 20,
    color: "#1A1A1A",
    textAlign: "center",
  },
  input: {
    height: 50,
    borderWidth: 1,
    borderColor: "#DDD",
    borderRadius: 12,
    paddingHorizontal: 16,
    marginBottom: 16,
    backgroundColor: "#F9F9F9",
    color: "#1A1A1A",
    fontSize: 16,
  },
  loginBtn: {
    backgroundColor: "#4CAF50",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },
  loginText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
  },
});
