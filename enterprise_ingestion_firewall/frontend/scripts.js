const API_BASE = "http://127.0.0.1:8001";

const messageInput = document.querySelector("#message");
const submitButton = document.querySelector("#submit");
const statusElement = document.querySelector("#status");
const resultElement = document.querySelector("#result");
const copyButton = document.querySelector("#copy");

document.querySelectorAll(".example").forEach((button) => {
  button.addEventListener("click", () => {
    messageInput.value = button.dataset.message || "";
    messageInput.focus();
  });
});

async function analyzeMessage() {
  const message = messageInput.value.trim();
  if (!message) {
    statusElement.textContent = "Enter a message before analyzing.";
    messageInput.focus();
    return;
  }

  submitButton.disabled = true;
  statusElement.textContent = "Analyzing...";
  copyButton.disabled = true;

  try {
    const response = await fetch(`${API_BASE}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ incognito: false, history: [], message }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || `Request failed (${response.status})`);
    }

    const displayResult = {
      intent: data.intent,
      risk_profile: data.risk_profile,
      priority: data.priority,
      requires_action: data.requires_action,
      summary: data.summary,
    };

    resultElement.textContent = JSON.stringify(displayResult, null, 2);
    copyButton.disabled = false;
    statusElement.textContent = `Complete - ${data.intent}`;
  } catch (error) {
    resultElement.textContent = "The request could not be completed.";
    statusElement.textContent = error.message;
  } finally {
    submitButton.disabled = false;
  }
}

submitButton.addEventListener("click", analyzeMessage);

messageInput.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
    analyzeMessage();
  }
});

copyButton.addEventListener("click", async () => {
  await navigator.clipboard.writeText(resultElement.textContent);
  statusElement.textContent = "JSON copied";
});

statusElement.textContent = `Backend: ${API_BASE}`;