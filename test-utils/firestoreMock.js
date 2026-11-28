let autoId = 0;

const mockFirestore = () => ({
  collection: jest.fn((_db, ...segments) => ({ type: "collection", path: segments.join("/") })),
  doc: jest.fn((base, ...segments) => {
    if (base?.type === "collection") {
      const id = segments[0] ?? `auto-id-${++autoId}`;
      return { type: "doc", id, path: `${base.path}/${id}` };
    }
    return { type: "doc", id: segments[segments.length - 1], path: segments.join("/") };
  }),
  getDoc: jest.fn(),
  getDocs: jest.fn(),
  setDoc: jest.fn(() => Promise.resolve()),
  addDoc: jest.fn(() => Promise.resolve({ id: "new-resume-id" })),
  updateDoc: jest.fn(() => Promise.resolve()),
  deleteDoc: jest.fn(() => Promise.resolve()),
  runTransaction: jest.fn(),
  writeBatch: jest.fn(),
  onSnapshot: jest.fn(),
  query: jest.fn((ref) => ref),
  orderBy: jest.fn(),
  serverTimestamp: jest.fn(() => "SERVER_TIME"),
});

// Builders for fake snapshots
const docSnap = (data, id = "doc-id") => ({
  id,
  exists: () => data !== undefined && data !== null,
  data: () => data ?? undefined,
});

const querySnap = (items) => ({
  docs: items.map(({ id, ...data }) => ({ id, data: () => data })),
});

module.exports = { mockFirestore, docSnap, querySnap };
