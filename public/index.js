// Table containers
const tables = {
  approved: document.getElementById("approved"),
  being_shopped: document.getElementById("being_shopped"),
  ready_for_pickup: document.getElementById("ready_for_pickup"),
  complete: document.getElementById("complete"),
};

// Fetch families by status
async function fetchFamilies(status) {
  try {
    const res = await fetch(`/api/recipients?status=${status}`);
    const data = await res.json();
    populateTable(status, data);
    return data;
  } catch (err) {
    console.error(err);
    return [];
  }
}

// Populate a table for a given status
function populateTable(status, families) {
  const container = tables[status];
  container.innerHTML = `<h4>${status.replace("_", " ").toUpperCase()}</h4>`; // replaces previous content

  const table = document.createElement("table");
  table.className = "table table-striped table-hover";

  table.innerHTML = `
      <thead class="table-primary">
        <tr>
          <th>Control #</th>
          <th>Children</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody></tbody>
    `;

  const tbody = table.querySelector("tbody");

  families.forEach((family) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
        <td>${family.control_number}</td>
        <td>${family.children
          .map((c) => c.gender + " " + c.age)
          .join(", ")}</td>
        <td>${family.status}</td>
    `;

    // tr.addEventListener("click", () => {
    //   // Placeholder for modal
    //   console.log("Clicked:", family);
    //   alert(`Clicked: ${family.control_number}`);
    // });

    tr.addEventListener("click", () => {
      switch (family.status) {
        case "approved":
          showApprovedModal(family);
          break;
        case "being_shopped":
          showBeingShoppedModal(family);
          break;
        case "ready_for_pickup":
          showReadyForPickupModal(family);
          break;
        default:
          console.warn("Unknown status:", family.status);
      }
    });

    tbody.appendChild(tr);
  });

  container.appendChild(table);
}

// Show only the selected table
// function showTable(status) {
//   Object.values(tables).forEach((t) => (t.style.display = "none"));
//   const tableDiv = tables[status];
//   if (tableDiv) tableDiv.style.display = "block";
// }

function showTable(status) {
  // Hide all tables
  Object.values(tables).forEach((t) => {
    t.style.display = "none";

    // Clear highlights in this table
    const rows = t.querySelectorAll("tr.table-highlight");
    rows.forEach((r) => r.classList.remove("table-highlight"));
  });

  // Show selected table
  const tableDiv = tables[status];
  if (tableDiv) tableDiv.style.display = "block";
}

// Show Approved table by default
Promise.all([
  fetchFamilies("approved"),
  fetchFamilies("being_shopped"),
  fetchFamilies("ready_for_pickup"),
  fetchFamilies("complete"),
]).then(() => {
  showTable("approved");
});

// Search function
async function searchControlNumber() {
  const controlNumber = document.getElementById("searchInput").value.trim();
  if (!controlNumber) return alert("Please enter a control number.");

  try {
    const res = await fetch(`/api/recipients?control_number=${controlNumber}`);
    const data = await res.json();

    if (!data || data.length === 0) {
      return alert(`No family found with control number ${controlNumber}`);
    }

    const family = Array.isArray(data) ? data[0] : data;

    // Show correct table and populate in case not already
    await fetchFamilies(family.status);
    showTable(family.status);

    const table = tables[family.status];
    if (!table)
      return console.error("Table not found for status:", family.status);

    const rows = table.querySelectorAll("tbody tr");
    rows.forEach((r) => r.classList.remove("table-highlight"));

    let matched = false;
    rows.forEach((r) => {
      if (r.cells[0].textContent.trim() === String(family.control_number)) {
        matched = true;
        r.classList.add("table-highlight");
        r.scrollIntoView({ behavior: "smooth", block: "center" });

        // Remove highlight after 2 seconds
        // setTimeout(() => r.classList.remove("table-highlight"), 2000);

        console.log("Would open modal for:", family);
      }
    });

    if (!matched) console.warn("No matching row found in the table.");
  } catch (err) {
    console.error("Search function error:", err);
    alert("Error fetching family data.");
  }
}

function showApprovedModal(family) {
  const modal = document.getElementById("approvedModal");
  modal.querySelector(".control-number").textContent = family.control_number;
  modal.querySelector(".children-info").textContent = family.children_summary;
  modal.querySelector(".notes").textContent = family.notes || "";
  modal.dataset.familyId = family.control_number;

  const bsModal = new bootstrap.Modal(modal);
  bsModal.show();
}

async function handleApprovedOk() {
  const modal = document.getElementById("approvedModal");
  const familyId = modal.dataset.familyId;

  try {
    const res = await fetch("/api/updateStatus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: familyId, newStatus: "being_shopped" }),
    });
    const data = await res.json();
    if (data.success) {
      // Refresh the affected tables only
      await refreshTable("approved");
      await refreshTable("being_shopped");
    } else {
      console.error("Failed to update status:", data);
    }
  } catch (err) {
    console.error(err);
  } finally {
    const bsModal = bootstrap.Modal.getInstance(modal);
    bsModal.hide();
  }
}

function showBeingShoppedModal(family) {
  const modal = document.getElementById("beingShoppedModal");
  modal.querySelector(".control-number").textContent = family.control_number;
  modal.querySelector(".shopping-info").textContent =
    family.shopping_list || "";
  modal.querySelector(".instructions").textContent = family.instructions || "";
  modal.dataset.familyId = family.control_number;
  new bootstrap.Modal(modal).show();
}

function showReadyForPickupModal(family) {
  const modal = document.getElementById("readyForPickupModal");

  // Populate existing info
  modal.querySelector(".control-number").textContent = family.control_number;
  modal.querySelector(".pickup-info").textContent = family.pickup_details || "";

  // Create or get the date input
  let dateInput = modal.querySelector("#pickupDate");
  if (!dateInput) {
    // Create input if it doesn't exist yet
    dateInput = document.createElement("input");
    dateInput.type = "date";
    dateInput.id = "pickupDate";
    dateInput.className = "form-control mb-2";
    modal.querySelector(".modal-body").appendChild(dateInput);
  }

  // Make sure it's editable
  dateInput.disabled = false;
  dateInput.readOnly = false;

  // Default to today if empty
  if (!dateInput.value) {
    dateInput.valueAsDate = new Date();
  }

  // Store family ID in modal dataset for use in OK handler
  modal.dataset.familyId = family.control_number;

  // Show the modal
  new bootstrap.Modal(modal).show();
}

async function handleReadyForPickupOk() {
  const modal = document.getElementById("readyForPickupModal");
  const familyId = modal.dataset.familyId;
  const pickupDateInput = document.getElementById("pickupDate");
  const pickupDate = pickupDateInput.value;

  if (!pickupDate) {
    return alert("Please select a pickup date before continuing.");
  }

  try {
    // Update database
    const res = await fetch("/api/updateStatus", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: familyId,
        newStatus: "complete",
        pickupDate,
      }),
    });

    const data = await res.json();

    if (!data.success) {
      console.error("Failed to update status:", data.error);
      return alert("Failed to update status. See console for details.");
    }

    // Refresh both tables
    await refreshTable("ready_for_pickup");
    await refreshTable("complete");

    // Optional: print completion tag
    //printCompletionTag(familyId);

  } catch (err) {
    console.error("Error updating status:", err);
    alert("Error updating status.");
  } finally {
    // Close modal
    bootstrap.Modal.getInstance(modal).hide();
  }
}
function moveRowToTable(familyId, newStatus) {
  // Find the row in any table
  let row;
  for (const table of Object.values(tables)) {
    row = table.querySelector(`tr[data-family-id='${familyId}']`);
    if (row) break;
  }

  if (!row) {
    console.warn("Row not found for family ID:", familyId);
    return;
  }

  // Remove from current table
  row.remove();

  // Append to new table
  const targetTable = tables[newStatus];
  if (!targetTable) {
    console.warn("Target table not found for status:", newStatus);
    return;
  }

  // Ensure <tbody> exists
  let tbody = targetTable.querySelector("tbody");
  if (!tbody) {
    tbody = document.createElement("tbody");
    targetTable.appendChild(tbody);
  }

  tbody.appendChild(row);
}

async function refreshTable(status) {
  try {
    const res = await fetch(`/api/recipients?status=${status}`);
    const families = await res.json();

    const table = tables[status];
    const tbody = table.querySelector("tbody");
    tbody.innerHTML = ""; // clear old rows

    families.forEach((family) => {
      const tr = document.createElement("tr");
      tr.dataset.familyId = family.control_number;

      tr.innerHTML = `
        <td>${family.control_number}</td>
        <td>${family.children
          .map((c) => `${c.gender} ${c.age}`)
          .join(", ")}</td>
        <td>${family.status}</td>
      `;

      // Add click handler based on current status
      switch (status) {
        case "approved":
          tr.addEventListener("click", () => showApprovedModal(family));
          break;
        case "being_shopped":
          tr.addEventListener("click", () => showBeingShoppedModal(family));
          break;
        case "ready_for_pickup":
          tr.addEventListener("click", () => showReadyForPickupModal(family));
          break;
        case "complete":
          tr.addEventListener("click", () => showCompleteModal(family));
          break;
      }

      tbody.appendChild(tr);
    });
  } catch (err) {
    console.error("Failed to refresh table:", err);
  }
}
