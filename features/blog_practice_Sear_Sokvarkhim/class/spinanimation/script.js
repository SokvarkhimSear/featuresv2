const circle = document.getElementById("myCircle")
const spinBtn = document.getElementById("spinBtn")

spinBtn.addEventListener("click", () => {
    if (circle.classList.contains("spin")) {
        circle.classList.remove("spin")
        spinBtn.textContent = "Spin!"
    } else {
        circle.style.transform = ""
        circle.classList.add("spin")
        spinBtn.textContent = "Stop!"
    }
})
