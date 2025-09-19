// mobile-tracker/app/dashboard.js
import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  FlatList,
  Alert,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  collection,
  query,
  where,
  onSnapshot,
  getDoc,
  getDocs,
  doc,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../constants/firebase";
import { useRouter } from "expo-router";
import MapView, { Marker } from "react-native-maps";
import * as Animatable from "react-native-animatable";
import * as Location from "expo-location";

export default function Dashboard() {
  const [empId, setEmpId] = useState(null);
  const [normalizedEmpId, setNormalizedEmpId] = useState(null);
  const [empDetails, setEmpDetails] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deviceLocation, setDeviceLocation] = useState({
    latitude: 6.9271,
    longitude: 79.8612,
  });

  const assignmentsUnsubRef = useRef(null);
  const locationSubRef = useRef(null);

  const router = useRouter();

  useEffect(() => {
    let mounted = true;

    (async () => {
      try {
        const rawId = await AsyncStorage.getItem("EMP_ID");
        if (!rawId) {
          router.replace("/");
          return;
        }

        const trimmed = rawId.trim();
        setEmpId(trimmed);

        const empQ = query(
          collection(db, "employees"),
          where("employeeId", "==", trimmed)
        );
        const empSnap = await getDocs(empQ);

        if (empSnap.empty) {
          Alert.alert("Not found", "Employee record not found in Firestore.");
          router.replace("/");
          return;
        }

        const doc0 = empSnap.docs[0];
        const found = { docId: doc0.id, data: doc0.data() };
        const canonical = found.data.employeeId;

        setNormalizedEmpId(canonical);
        setEmpDetails(found.data);

        // Assignments listener
        const qAssign = query(
          collection(db, "projectAssignments"),
          where("employeeId", "==", canonical)
        );
        const unsubAssign = onSnapshot(qAssign, async (snap) => {
          const rows = await Promise.all(
            snap.docs.map(async (d) => {
              const a = d.data();
              let project = { pname: "(Deleted Project)", projectdescription: "", projectduration: "" };
              try {
                const pjSnap = await getDoc(doc(db, "projects", a.projectId));
                if (pjSnap.exists()) project = pjSnap.data();
              } catch (e) { console.warn("Project fetch failed", e); }
              return { id: d.id, role: a.role, assignedAt: a.assignedDate ?? null, project };
            })
          );
          if (mounted) setAssignments(rows);
          if (mounted) setLoading(false);
        });
        assignmentsUnsubRef.current = unsubAssign;

        // Request permissions
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== "granted") {
          Alert.alert("Permission denied", "Location permission is required.");
          return;
        }

        // Get current location immediately
        const currentLoc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Highest });
        const { latitude, longitude } = currentLoc.coords;
        setDeviceLocation({ latitude, longitude });

        // Start live tracking
        locationSubRef.current = await Location.watchPositionAsync(
          { accuracy: Location.Accuracy.Highest, timeInterval: 3000, distanceInterval: 2 },
          async (loc) => {
            const { latitude, longitude } = loc.coords;
            setDeviceLocation({ latitude, longitude });

            // Update Firestore
            await setDoc(
              doc(db, "locations", canonical),
              { lat: latitude, lng: longitude, timestamp: serverTimestamp(), active: true },
              { merge: true }
            ).catch((e) => console.error("Location write error", e));
          }
        );

      } catch (err) {
        console.error("Dashboard init error", err);
        Alert.alert("Error", "Failed to initialize dashboard.");
        router.replace("/");
      }
    })();

    return () => {
      mounted = false;
      if (assignmentsUnsubRef.current) assignmentsUnsubRef.current();
      if (locationSubRef.current) locationSubRef.current.remove();
    };
  }, []);

  const handleLogout = async () => {
    if (locationSubRef.current) locationSubRef.current.remove();
    await AsyncStorage.removeItem("EMP_ID");
    router.replace("/");
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#4CAF50" />
        <Text style={{ marginTop: 8, color: "#555" }}>Loading dashboard...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Animatable.View animation="fadeInDown" duration={800} style={styles.header}>
        <Text style={styles.headerText}>
          {empDetails?.employeeName ?? "(Unknown)"} — {normalizedEmpId || empId}
        </Text>
        <TouchableOpacity onPress={handleLogout} style={styles.logoutBtn}>
          <Text style={styles.logoutText}>Logout</Text>
        </TouchableOpacity>
      </Animatable.View>

      <Animatable.View animation="fadeInUp" delay={200} style={styles.card}>
        <Text style={styles.bold}>{empDetails?.employeeName ?? "(No name)"}</Text>
        <Text style={styles.label}>ID: {empDetails?.employeeId ?? normalizedEmpId ?? empId}</Text>
        <Text style={styles.label}>📞 {empDetails?.employeePhone ?? "-"}</Text>
        <Text style={styles.label}>🏠 {empDetails?.employeeAddress ?? "-"}</Text>
      </Animatable.View>

      <Animatable.View animation="fadeInUp" delay={400} style={styles.card}>
        <Text style={styles.bold}>📍 Live Location</Text>
        <View style={styles.mapContainer}>
          <MapView
            style={{ flex: 1 }}
            region={{
              latitude: deviceLocation.latitude,
              longitude: deviceLocation.longitude,
              latitudeDelta: 0.01,
              longitudeDelta: 0.01,
            }}
          >
            <Marker coordinate={deviceLocation} title={empDetails?.employeeName || "Employee"} />
          </MapView>
          <Text style={styles.timestamp}>Updating location...</Text>
        </View>
      </Animatable.View>

      <Text style={styles.sectionTitle}>📂 Assigned Projects</Text>
      {assignments.length === 0 ? (
        <Animatable.Text animation="fadeIn" style={styles.noData}>No assignments</Animatable.Text>
      ) : (
        <FlatList
          data={assignments}
          keyExtractor={(item) => item.id}
          renderItem={({ item, index }) => (
            <Animatable.View animation="fadeInUp" delay={index * 150} style={styles.card}>
              <Text style={styles.projectName}>{item.project.pname}</Text>
              <Text style={styles.label}>📝 {item.project.projectdescription || "No description"}</Text>
              <Text style={styles.label}>⏳ Duration: {item.project.projectduration ?? "-"}</Text>
              <Text style={styles.roleText}>🎯 Role: {item.role}</Text>
            </Animatable.View>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 16, backgroundColor: "#F0F4F8" },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 16, backgroundColor: "#4CAF50", padding: 14, borderRadius: 14, shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 6, elevation: 4 },
  headerText: { fontSize: 18, fontWeight: "700", color: "#fff" },
  logoutBtn: { backgroundColor: "#FF5252", paddingVertical: 6, paddingHorizontal: 12, borderRadius: 8 },
  logoutText: { color: "#fff", fontWeight: "600" },
  sectionTitle: { fontSize: 16, fontWeight: "700", marginTop: 16, marginBottom: 8, color: "#333" },
  card: { padding: 16, borderRadius: 14, marginBottom: 12, backgroundColor: "#fff", shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 6, elevation: 3 },
  projectName: { fontWeight: "700", fontSize: 16, marginBottom: 6, color: "#2196F3" },
  bold: { fontWeight: "700", fontSize: 16, marginBottom: 6, color: "#222" },
  label: { fontSize: 14, color: "#555", marginBottom: 2 },
  roleText: { color: "#4CAF50", fontWeight: "600", marginTop: 4 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  mapContainer: { height: 220, marginTop: 8, borderRadius: 12, overflow: "hidden", borderWidth: 1, borderColor: "#ddd" },
  timestamp: { marginTop: 6, fontStyle: "italic", fontSize: 12, color: "#777" },
  noData: { color: "#999", textAlign: "center", marginVertical: 12 },
});
