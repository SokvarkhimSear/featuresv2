const box = document.getElementById("myBox")
const animateBtn = document.getElementById("animateBtn")

animateBtn.addEventListener("click", () => {
    box.classList.add("bounce")
    setTimeout(() => box.classList.remove("bounce"), 500)
})