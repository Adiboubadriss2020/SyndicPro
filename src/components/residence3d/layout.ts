import { Apartment, Building } from "../../types";

export type ResidenceUnitBlock = {
  key: string;
  apartmentId?: string;
  label: string;
  status: "Occupied" | "Vacant";
  unitType: "appartement" | "bureau";
  floor: number;
  col: number;
  clickable: boolean;
};

export type ResidenceBuildingLayout = {
  buildingId: string;
  name: string;
  floors: number;
  columns: number;
  units: ResidenceUnitBlock[];
  index: number;
};

function sortApartments(a: Apartment, b: Apartment) {
  const floorA = a.floor ?? 0;
  const floorB = b.floor ?? 0;
  if (floorA !== floorB) return floorA - floorB;
  return String(a.unitNumber).localeCompare(String(b.unitNumber), undefined, {
    numeric: true,
  });
}

/**
 * Build a floor × column grid so each real apartment/bureau is represented,
 * filling remaining slots as empty placeholders when declared count is higher.
 */
export function buildResidenceLayouts(
  buildings: Building[],
  apartments: Apartment[]
): ResidenceBuildingLayout[] {
  return buildings.map((building, index) => {
    const units = apartments
      .filter((a) => a.buildingId === building.id)
      .sort(sortApartments);

    const declared =
      units.length > 0
        ? Math.max(
            units.length,
            building.actualApartmentsCount || 0,
            building.totalApartments || 0
          )
        : Math.max(
            building.actualApartmentsCount || 0,
            building.totalApartments || 0,
            0
          );

    const targetCount = Math.max(declared, units.length);
    const floorsFromUnits = units.reduce(
      (max, u) => Math.max(max, u.floor ?? 1),
      1
    );
    let floors = Math.max(building.floors || 1, floorsFromUnits, 1);

    let columns = Math.max(
      2,
      Math.ceil(targetCount / floors) || 2,
      ...groupByFloor(units).map((g) => g.length),
      1
    );

    // Prefer a squat modern look (wider rather than ultra-tall) when many units
    while (floors > 12 && columns * (floors - 1) >= targetCount) {
      floors -= 1;
      columns = Math.max(2, Math.ceil(targetCount / floors));
    }

    const grid: (ResidenceUnitBlock | null)[][] = Array.from(
      { length: floors },
      () => Array.from({ length: columns }, () => null)
    );

    // Place real apartments by floor when possible
    const remaining = [...units];
    remaining.forEach((apt) => {
      const floorIndex = Math.min(
        Math.max((apt.floor ?? 1) - 1, 0),
        floors - 1
      );
      let col = grid[floorIndex].findIndex((cell) => cell === null);
      if (col === -1) {
        // Overflow to next free cell in building
        outer: for (let f = 0; f < floors; f++) {
          for (let c = 0; c < columns; c++) {
            if (!grid[f][c]) {
              grid[f][c] = unitFromApt(apt, f, c);
              remaining.splice(remaining.indexOf(apt), 1);
              break outer;
            }
          }
        }
        return;
      }
      grid[floorIndex][col] = unitFromApt(apt, floorIndex, col);
    });

    // Fill remaining empty cells as vacant placeholders up to targetCount
    let placed = countPlaced(grid);
    for (let f = 0; f < floors && placed < targetCount; f++) {
      for (let c = 0; c < columns && placed < targetCount; c++) {
        if (!grid[f][c]) {
          grid[f][c] = {
            key: `ph-${building.id}-${f}-${c}`,
            label: `${f + 1}${String.fromCharCode(65 + c)}`,
            status: "Vacant",
            unitType: "appartement",
            floor: f,
            col: c,
            clickable: false,
          };
          placed++;
        }
      }
    }

    const blocks: ResidenceUnitBlock[] = [];
    for (let f = 0; f < floors; f++) {
      for (let c = 0; c < columns; c++) {
        const cell = grid[f][c];
        if (cell) blocks.push(cell);
      }
    }

    return {
      buildingId: building.id,
      name: building.name,
      floors,
      columns,
      units: blocks,
      index,
    };
  });
}

function unitFromApt(
  apt: Apartment,
  floor: number,
  col: number
): ResidenceUnitBlock {
  return {
    key: apt.id,
    apartmentId: apt.id,
    label: apt.unitNumber,
    status: apt.status,
    unitType: apt.unitType === "bureau" ? "bureau" : "appartement",
    floor,
    col,
    clickable: true,
  };
}

function groupByFloor(units: Apartment[]) {
  const map = new Map<number, Apartment[]>();
  units.forEach((u) => {
    const f = u.floor ?? 1;
    if (!map.has(f)) map.set(f, []);
    map.get(f)!.push(u);
  });
  return Array.from(map.values());
}

function countPlaced(grid: (ResidenceUnitBlock | null)[][]) {
  let n = 0;
  grid.forEach((row) => row.forEach((cell) => {
    if (cell) n++;
  }));
  return n;
}

export const UNIT_COLORS = {
  occupied: "#2E7D32",
  vacant: "#90A4AE",
  bureauOccupied: "#1565C0",
  bureauVacant: "#64B5F6",
  structure: "#ECEFF1",
  structureDark: "#CFD8DC",
  frame: "#546E7A",
  ground: "#E8EAF0",
  accent: "#153D6D",
} as const;

export function colorForUnit(unit: ResidenceUnitBlock): string {
  if (unit.unitType === "bureau") {
    return unit.status === "Occupied"
      ? UNIT_COLORS.bureauOccupied
      : UNIT_COLORS.bureauVacant;
  }
  return unit.status === "Occupied"
    ? UNIT_COLORS.occupied
    : UNIT_COLORS.vacant;
}
