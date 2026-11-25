const API_BASE = "http://127.0.0.1:8001";
const SESSION_STORAGE_KEY = "ingestion-firewall-session";

const form = document.querySelector("#message-form");
const messageInput = document.querySelector("#message");
const submitButton = document.querySelector("#submit");
const statusElement = document.querySelector("#status");
const conversation = document.querySelector("#conversation");
const welcome = document.querySelector("#welcome");
const newChatButton = document.querySelector("#new-chat");

let sessionId = getSessionId();

function getSessionId() {
  let id = localStorage.getItem(SESSION_STORAGE_KEY);
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem(SESSION_STORAGE_KEY, id);
  }
  return id;
}

function addUserMessage(text) {
  const message = document.createElement("article");
  message.className = "user-message";
  message.textContent = text;
  conversation.append(message);
  return message;
}

function makeAssistantMessage() {
  const message = document.createElement("article");
  message.className = "assistant-message";

  const identity = document.createElement("div");
  identity.className = "assistant-identity";
  const avatar = document.createElement("span");
  avatar.className = "assistant-avatar";
  avatar.setAttribute("aria-hidden", "true");
  avatar.textContent = "✦";
  const label = document.createElement("span");
  label.textContent = "AI Assistant";
  identity.append(avatar, label);

  const answer = document.createElement("p");
  answer.className = "assistant-answer";
  answer.textContent = "Thinking...";
  message.append(identity, answer);
  conversation.append(message);

  return { message, answer };
}

function addIntentDetails(parent, data) {
  const details = document.createElement("details");
  details.className = "intent-details";

  const summary = document.createElement("summary");
  summary.textContent = "Detected Intent (Week 1)";
  details.append(summary);

  const fields = document.createElement("dl");
  fields.className = "intent-fields";
  const labels = [
    ["intent", "Intent"],
    ["risk_profile", "Risk profile"],
    ["priority", "Priority"],
    ["requires_action", "Requires action"],
    ["summary", "Summary"],
  ];

  for (const [key, label] of labels) {
    const term = document.createElement("dt");
    term.textContent = label;
    const value = document.createElement("dd");
    value.textContent = String(data[key]);
    fields.append(term, value);
  }

  details.append(fields);
  parent.append(details);
}

async function sendMessage(text) {
  const message = text.trim();
  if (!message || submitButton.disabled) return;

  welcome.hidden = true;
  addUserMessage(message);
  const assistant = makeAssistantMessage();
  messageInput.value = "";
  messageInput.style.height = "auto";
  submitButton.disabled = true;
  statusElement.textContent = "Thinking...";
  conversation.scrollTop = conversation.scrollHeight;

  try {
    const response = await fetch(`${API_BASE}/api/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        incognito: false,
        history: [],
        session_id: sessionId,
        message,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.detail || `Request failed (${response.status})`);
    }

    assistant.answer.textContent = data.response_markdown;
    addIntentDetails(assistant.message, data);
    statusElement.textContent = "Ready";
  } catch (error) {
    assistant.answer.textContent = error.message || "Could not reach the assistant.";
    assistant.message.classList.add("request-error");
    statusElement.textContent = "Connection error";
  } finally {
    submitButton.disabled = false;
    messageInput.focus();
    conversation.scrollTop = conversation.scrollHeight;
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  sendMessage(messageInput.value);
});

messageInput.addEventListener("input", () => {
  messageInput.style.height = "auto";
  messageInput.style.height = `${Math.min(messageInput.scrollHeight, 160)}px`;
});

messageInput.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

document.querySelectorAll(".prompt-card").forEach((button) => {
  button.addEventListener("click", () => sendMessage(button.dataset.prompt || ""));
});

newChatButton.addEventListener("click", () => {
  sessionId = crypto.randomUUID();
  localStorage.setItem(SESSION_STORAGE_KEY, sessionId);
  conversation.replaceChildren(welcome);
  welcome.hidden = false;
  statusElement.textContent = "New chat";
  messageInput.value = "";
  messageInput.focus();
});
