const form = document.getElementById("secret-form");

form.addEventListener("submit", (event) => {
  event.preventDefault();

  // Данные намеренно никуда не отправляются и не сохраняются.
  // После отправки демо-формы открывается шуточное видео.
  window.location.href = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
});
