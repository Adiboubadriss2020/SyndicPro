const XLSX = require('xlsx');

const data = [
    { Name: "Sunny Gardens", Address: "123 Palm Ave, Casablanca", Buildings: 3 },
    { Name: "Ocean View Complex", Address: "45 Corniche Blvd, Tangier", Buildings: 5 },
    { Name: "Atlas Residency", Address: "88 Gueliz St, Marrakech", Buildings: 2 },
    { Name: "Royal Palms", Address: "10 Golf Rd, Rabat", Buildings: 8 },
    { Name: "Victory Heights", Address: "22 Victory Ln, Fes", Buildings: 4 }
];

const ws = XLSX.utils.json_to_sheet(data);
const wb = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(wb, ws, "Residences");

XLSX.writeFile(wb, "test_residences.xlsx");
console.log("Excel file generated successfully: test_residences.xlsx");
