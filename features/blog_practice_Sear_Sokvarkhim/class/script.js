const input = document.getElementById("name-input")
const greeting = document.getElementById("greeting")

input.addEventListener("keydown", (e)=> {
    greeting.textContent = "Typing..."

    if (e.key==="Enter") {
        greeting.textContent = "Hello, "+input.ariaValueMax+"!"
    }

    if (e.key ==="Backspace" && input.value.length===1) {
        greeting.textContent=""
    }

})