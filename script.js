/**
 * PLACFV OD Lookup Script
 * Uses SheetJS to read an Excel file and search for On-Duty dates.
 */

// Global state to store parsed excel data
let odData = [];
let isDataLoaded = true; // Set directly to true, as we now fetch on-demand!

// DOM Elements
const regInput = document.getElementById('reg-input');
const searchBtn = document.getElementById('search-btn');
const charCount = document.getElementById('char-count');
const resultsDiv = document.getElementById('results');

// Setup event listeners
document.addEventListener('DOMContentLoaded', init);

function init() {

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
async function searchOD() {
    const query = regInput.value.trim().toUpperCase();

    // Validation
    if (query.length === 0) {
        showError("Please enter your register number");
        regInput.classList.add('error');
        return;
    }
    
    if (query.length < 10) { 
        showError("Register number seems too short");
        regInput.classList.add('error');
        return;
    }

    // Update UI to show loading state
    const originalBtnText = searchBtn.innerHTML;
    searchBtn.innerHTML = '<span>Searching...</span>';
    searchBtn.disabled = true;

    try {
        // We now fetch EXACTLY what we need from our secure backend API,
        // preventing anyone from downloading the full CSV.
        const response = await fetch(`/api/search?reg=${encodeURIComponent(query)}`);
        
        if (!response.ok) {
            throw new Error("API responded with an error.");
        }

        const studentRecords = await response.json();
        displayResults(query, studentRecords);

    } catch (err) {
        console.error("Search Error:", err);
        showError("Servers are currently busy or unavailable. Please try again later.");
    } finally {
        // Restore button state
        searchBtn.innerHTML = originalBtnText;
        searchBtn.disabled = false;
    }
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
