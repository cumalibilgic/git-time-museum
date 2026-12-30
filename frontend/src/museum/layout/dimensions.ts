/** Architectural measurements shared by the layout and the renderer (metres). */
export const DIMENSIONS = {
  hallWidth: 9.4,
  hallHeight: 5.2,
  atriumWidth: 16,
  atriumHeight: 7.6,
  /** Free space with the chronograph in front of the first atrium bay. */
  atriumLobby: 11,
  vestibuleWidth: 8,
  vestibuleDepth: 6,
  bayDepth: 5.2,
  slotSpacing: 2.6,
  slotsPerBay: 4,
  /** Clear wall between the entrance and the first bay. */
  nearMargin: 4.6,
  farMargin: 1.4,
  corridorWidth: 5,
  corridorHeight: 4,
  corridorMargin: 2.2,
  doorWidth: 2.8,
  doorHeight: 3,
  wallThickness: 0.6,
  /** Exhibits never reach further into the room than this. */
  exhibitDepth: 1.35,
} as const;

/** Presentation limits. They never remove data, only group it. */
export const MUSEUM_LIMITS = {
  maxHalls: 160,
  maxExhibitsPerHall: 40,
} as const;
