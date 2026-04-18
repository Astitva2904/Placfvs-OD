/**
 * PLACFV OD Lookup Script
 * Uses SheetJS to read an Excel file and search for On-Duty dates.
 */

// Global state to store parsed excel data
let odData = [];
let isDataLoaded = false;

// DOM Elements
const regInput = document.getElementById('reg-input');
const searchBtn = document.getElementById('search-btn');
const charCount = document.getElementById('char-count');
const resultsDiv = document.getElementById('results');

// Setup event listeners
document.addEventListener('DOMContentLoaded', init);

function init() {
    // Attempt to load the data file automatically on startup
    loadData();

    // Input handlers
    regInput.addEventListener('input', handleInput);
    regInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            searchOD();
        }
    });
}

function handleInput(e) {
    // Auto-uppercase and filter non-alphanumeric
    let val = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
    e.target.value = val;
    
    // Update character count
    charCount.textContent = val.length;
    
    // Remove error styling if present
    regInput.classList.remove('error');
    
    // Auto trigger search if exactly 15 chars (optional, but good UX)
    if (val.length === 15 && isDataLoaded) {
        // searchOD(); // Un-comment to enable auto-search
    }
}

/**
 * Load Data from a Public Google Sheet (Highly Recommended for Vercel/Web)
 * 1. Create a Google Sheet with columns: RegisterNumber, Name, Date
 * 2. Click Share -> "Anyone with the link can view"
 * 3. Copy the Spreadsheet ID from the URL
 *    (e.g., docs.google.com/spreadsheets/d/THIS_IS_THE_ID/edit)
 */
const GOOGLE_SHEET_ID = "15-D6J4Z0F8GYs-bbx35B8DUvlzPmAsjmTIbCmudNdtY"; // Paste your Google Sheet ID here
const GOOGLE_SHEET_URL = `https://docs.google.com/spreadsheets/d/${GOOGLE_SHEET_ID}/export?format=csv`;

async function loadData() {
    try {
        if (!GOOGLE_SHEET_ID) {
            console.warn("No Google Sheet ID provided. Falling back to local data.xlsx or placeholder data.");
            await loadLocalExcelData();
            return;
        }

        // Attach a timestamp to the URL to bypass the browser cache and get real-time data
        const response = await fetch(GOOGLE_SHEET_URL + "&_=" + new Date().getTime());
        if (!response.ok) throw new Error("Failed to fetch Google Sheet");
        
        const text = await response.text();
        
        // Simple and safe CSV parser to prevent date mangling by SheetJS
        const rows = text.split('\n');
        if (rows.length > 0) {
            const headers = rows[0].split(',').map(h => h.trim().toLowerCase().replace(/\s+/g, ''));
            
            odData = [];
            for (let i = 1; i < rows.length; i++) {
                if (!rows[i].trim()) continue;
                
                // Handle basic CSV commas
                const cols = rows[i].split(',');
                const obj = {};
                
                for(let j = 0; j < headers.length; j++) {
                    obj[headers[j]] = cols[j] ? cols[j].trim() : "";
                }
                odData.push(obj);
            }
        }

        isDataLoaded = true;
        console.log("Google Sheets data loaded successfully.");
    } catch (error) {
        console.error("Error loading data:", error);
        loadPlaceholderData();
    }
}

async function loadLocalExcelData() {
    try {
        const response = await fetch('data.xlsx');
        if (!response.ok) {
            loadPlaceholderData(); 
            return;
        }
        const arrayBuffer = await response.arrayBuffer();
        const workbook = XLSX.read(arrayBuffer, { type: 'array' });
        const worksheet = workbook.Sheets[workbook.SheetNames[0]];
        const json = XLSX.utils.sheet_to_json(worksheet, { defval: "" });
        
        odData = json.map(row => {
            const normalized = {};
            for (let key in row) {
                normalized[key.toLowerCase().replace(/\s+/g, '')] = row[key];
            }
            return normalized;
        });
        isDataLoaded = true;
    } catch (error) {
        loadPlaceholderData();
    }
}

/**
 * Loads some dummy data if the excel file isn't uploaded yet so you can test the UI
 */
function loadPlaceholderData() {
    odData = [
        { registernumber: "RA2311032010048", name: "Astitva Mishra", date: "15-Aug-2026", reason: "Placement Drive" },
        { registernumber: "RA2311032010048", name: "Astitva Mishra", date: "16-Aug-2026", reason: "Pre-placement Talk" },
        { registernumber: "RA1234567890123", name: "John Doe", date: "20-Aug-2026", reason: "Mock Interview" },
    ];
    isDataLoaded = true;
}

/**
 * Formats Excel date serial numbers to readable strings if needed
 * (SheetJS usually handles strings if cell formatted as text, but good to have)
 */
function formatDate(dateValue) {
    if (!dateValue) return "Unknown Date";
    // We are now safely fetching exactly what Google Sheets outputs as text!
    return String(dateValue).trim();
}

/**
 * Main Search Function
 */
function searchOD() {
    const query = regInput.value.trim().toUpperCase();

    // Validation
    if (query.length === 0) {
        showError("Please enter your register number");
        regInput.classList.add('error');
        return;
    }
    
    if (query.length < 10) { // Allowing slightly shorter just in case, though 15 is expected
        showError("Register number seems too short");
        regInput.classList.add('error');
        return;
    }

    // Filter data based on query
    // We check various common key names that might be in the excel:
    // 'registernumber', 'regno', 'register', 'registerno', 'registrationnumber'
    const studentRecords = odData.filter(row => {
        const rowReg = String(row.registernumber || row.regno || row.register || row.registerno || row.registrationnumber || "").toUpperCase();
        return rowReg === query;
    });

    displayResults(query, studentRecords);
}

function displayResults(query, records) {
    resultsDiv.classList.remove('hidden');
    resultsDiv.innerHTML = '';

    if (records.length === 0) {
        showError("No On-Duty records found for <br><strong>" + query + "</strong>");
        return;
    }

    // Get student name if available (from the first record)
    const studentName = records[0].name || records[0].studentname || "Student";
    const initials = studentName !== "Student" ? studentName.charAt(0).toUpperCase() : "S";

    // Build the Student Banner
    let html = `
        <div class="student-info">
            <div class="student-avatar">${initials}</div>
            <div class="student-details">
                <h3>${studentName}</h3>
                <p>Register No. ${query}</p>
            </div>
        </div>
        <div class="od-dates-grid">
    `;

    // Map the dates
    records.forEach(record => {
        // Attempt to find the date column
        const rawDate = record.date || record.oddate || record.day;
        const formattedDate = formatDate(rawDate);
        
        html += `
            <div class="od-date-chip">
                <div class="dot"></div>
                <span>${formattedDate}</span>
            </div>
        `;
    });

    html += `
        </div>
        <p class="od-count">Total ODs: ${records.length}</p>
    `;

    resultsDiv.innerHTML = html;
}

function showError(message) {
    resultsDiv.classList.remove('hidden');
    resultsDiv.innerHTML = `
        <div class="result-error">
            <div class="error-icon">😕</div>
            <h3>Not Found</h3>
            <p>${message}</p>
        </div>
    `;
}
