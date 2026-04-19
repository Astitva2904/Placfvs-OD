export default async function handler(req, res) {
    const { reg } = req.query;

    if (!reg) {
        return res.status(400).json({ error: "Register number is required." });
    }

    // This URL will be completely hidden from anyone inspecting your website's code!
    const GOOGLE_SHEET_ID = "15-D6J4Z0F8GYs-bbx35B8DUvlzPmAsjmTIbCmudNdtY";
    const GOOGLE_SHEET_URL = `https://docs.google.com/spreadsheets/d/${GOOGLE_SHEET_ID}/export?format=csv`;

    try {
        const response = await fetch(GOOGLE_SHEET_URL + "&_=" + Date.now());
        if (!response.ok) {
            throw new Error("Failed to fetch Google Sheet");
        }

        const text = await response.text();
        const rows = text.split('\n');
        
        if (rows.length === 0) {
            return res.status(200).json([]);
        }

        const headers = rows[0].split(',').map(h => h.trim().toLowerCase().replace(/\s+/g, ''));
        const query = String(reg).toUpperCase();
        let studentRecords = [];

        // Parse and filter strictly on the backend!
        for (let i = 1; i < rows.length; i++) {
            if (!rows[i].trim()) continue;

            const cols = rows[i].split(',');
            const obj = {};
            
            for(let j = 0; j < headers.length; j++) {
                obj[headers[j]] = cols[j] ? cols[j].trim() : "";
            }

            const rowReg = String(obj.registernumber || obj.regno || obj.register || obj.registerno || obj.registrationnumber || "").toUpperCase();
            
            if (rowReg === query) {
                studentRecords.push(obj);
            }
        }

        // We ONLY send back data belonging to this ONE student! Privacy strictly maintained.
        res.status(200).json(studentRecords);

    } catch (error) {
        console.error("Vercel Backend API Error:", error);
        res.status(500).json({ error: "Failed to fetch data from the server." });
    }
}
