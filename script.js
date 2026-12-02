const form = document.getElementById("quest-form");
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const status = document.getElementById("status");
  const email = document.getElementById("email").value.trim();
  const code = document.getElementById("code").value.trim();
  const consent = document.getElementById("consent").checked;
  status.textContent = "Отправка...";
  try {
    const response = await fetch("/api/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, code, consent })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Не удалось отправить.");
    window.location.href = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
  } catch (error) {
    status.textContent = error.message;
  }
});
