// seed sample reports, or clean seed and cycle reports in flowtify-azure only

const fs = require("node:fs");
const path = require("node:path");
const { initializeApp } = require("firebase/app");
const { getAuth, signInWithEmailAndPassword, signOut } = require("firebase/auth");
const {
  getFirestore,
  collection,
  addDoc,
  serverTimestamp,
  query,
  where,
  getDocs,
  deleteDoc,
} = require("firebase/firestore");

const seedPrefix = "[lyra-seed]";
const cyclePrefix = "[lyra-cycle]";
const seedCount = 40;
const allowedProject = "flowtify-azure";
const lyraRoot = path.join(__dirname, "..");

function loadEnvFile(envPath) {
  if (!fs.existsSync(envPath)) return;

  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const cut = trimmed.indexOf("=");
    if (cut === -1) continue;
    const key = trimmed.slice(0, cut);
    const value = trimmed.slice(cut + 1);
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

function requireEnv(name) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} must be set`);
  return value;
}

function geohash(lat, lng) {
  const base32 = "0123456789bcdefghjkmnpqrstuvwxyz";
  let latMin = -90;
  let latMax = 90;
  let lngMin = -180;
  let lngMax = 180;
  let hash = "";
  let isEven = true;
  let bit = 0;
  let ch = 0;

  while (hash.length < 8) {
    if (isEven) {
      const mid = (lngMin + lngMax) / 2;
      if (lng > mid) {
        ch |= 1 << (4 - bit);
        lngMin = mid;
      } else {
        lngMax = mid;
      }
    } else {
      const mid = (latMin + latMax) / 2;
      if (lat > mid) {
        ch |= 1 << (4 - bit);
        latMin = mid;
      } else {
        latMax = mid;
      }
    }
    isEven = !isEven;
    if (bit < 4) {
      bit += 1;
    } else {
      hash += base32[ch];
      bit = 0;
      ch = 0;
    }
  }

  return hash;
}

const places = [
  { brg: "Lahug", city: "Cebu City", lat: 10.3286, lng: 123.8988 },
  { brg: "Guadalupe", city: "Cebu City", lat: 10.3136, lng: 123.8831 },
  { brg: "Mabolo", city: "Cebu City", lat: 10.3189, lng: 123.9136 },
  { brg: "Talamban", city: "Cebu City", lat: 10.3567, lng: 123.9139 },
  { brg: "Banilad", city: "Cebu City", lat: 10.3412, lng: 123.9114 },
  { brg: "Pardo", city: "Cebu City", lat: 10.2814, lng: 123.8586 },
  { brg: "Mandaue Poblacion", city: "Mandaue City", lat: 10.3236, lng: 123.9222 },
  { brg: "Basak", city: "Lapu-Lapu City", lat: 10.2925, lng: 123.9631 },
  { brg: "Poblacion", city: "Talisay City", lat: 10.2447, lng: 123.8494 },
  { brg: "Consolacion Poblacion", city: "Consolacion", lat: 10.3766, lng: 123.9573 },
];

const severities = ["low", "moderate", "high", "severe"];

function prefixQuery(db, prefix) {
  return query(
    collection(db, "reports"),
    where("description", ">=", prefix),
    where("description", "<=", `${prefix}\uf8ff`)
  );
}

function seedQuery(db) {
  return prefixQuery(db, seedPrefix);
}

async function signIn(auth, emailKey, passwordKey) {
  const email = requireEnv(emailKey);
  const password = requireEnv(passwordKey);
  const credential = await signInWithEmailAndPassword(auth, email, password);
  return credential.user;
}

async function seedReports(db, user) {
  const existing = await getDocs(seedQuery(db));
  if (!existing.empty) {
    throw new Error("seed reports already exist; run cleanup first");
  }

  for (let i = 0; i < seedCount; i += 1) {
    const place = places[i % places.length];
    const lat = place.lat + (i % 5) * 0.001;
    const lng = place.lng + (i % 4) * 0.001;
    const severity = severities[i % severities.length];

    await addDoc(collection(db, "reports"), {
      userId: user.uid,
      description: `${seedPrefix} sample flood report ${i + 1} in ${place.brg}`,
      severity,
      location: {
        lat,
        lng,
        brg: place.brg,
        city: place.city,
      },
      geohash: geohash(lat, lng),
      photoUrl: [],
      status: "pending",
      createdAt: serverTimestamp(),
      verifiedAt: null,
      verifiedBy: null,
      resolvedAt: null,
      resolvedBy: null,
      rejectedAt: null,
      rejectedBy: null,
      rejectionReason: "",
      comments: [],
    });
  }

  console.log(`seeded ${seedCount} reports`);
}

async function cleanupReports(db, prefix, label) {
  const existing = await getDocs(prefixQuery(db, prefix));
  for (const report of existing.docs) {
    await deleteDoc(report.ref);
  }
  console.log(`deleted ${existing.size} ${label} reports`);
}

async function main() {
  const command = process.argv[2];
  if (command !== "seed" && command !== "cleanup" && command !== "cleanup-cycle") {
    throw new Error("usage: node scripts/seed.js seed|cleanup|cleanup-cycle");
  }

  loadEnvFile(path.join(lyraRoot, ".env"));
  const flowtifyEnv = path.resolve(
    lyraRoot,
    process.env.FLOWTIFY_ENV_FILE || "../Flowtify/.env"
  );
  loadEnvFile(flowtifyEnv);

  const projectId = requireEnv("NEXT_PUBLIC_FIREBASE_PROJECT_ID");
  if (projectId !== allowedProject) {
    throw new Error(`seed refuses firebase project ${projectId}`);
  }

  const app = initializeApp({
    apiKey: requireEnv("NEXT_PUBLIC_FIREBASE_API_KEY"),
    authDomain: requireEnv("NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN"),
    projectId,
    storageBucket: requireEnv("NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET"),
    messagingSenderId: requireEnv("NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID"),
    appId: requireEnv("NEXT_PUBLIC_FIREBASE_APP_ID"),
  });
  const auth = getAuth(app);
  const db = getFirestore(app);

  if (command === "seed") {
    const user = await signIn(
      auth,
      "FLOWTIFY_RESIDENT_EMAIL",
      "FLOWTIFY_RESIDENT_PASSWORD"
    );
    await seedReports(db, user);
  } else if (command === "cleanup") {
    await signIn(auth, "FLOWTIFY_ADMIN_EMAIL", "FLOWTIFY_ADMIN_PASSWORD");
    await cleanupReports(db, seedPrefix, "seed");
  } else {
    await signIn(auth, "FLOWTIFY_ADMIN_EMAIL", "FLOWTIFY_ADMIN_PASSWORD");
    await cleanupReports(db, cyclePrefix, "cycle");
  }

  await signOut(auth);
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});