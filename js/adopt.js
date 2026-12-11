const cards = document.querySelectorAll(".pet-card");
const adoptForm = document.getElementById("adoption-form");
const adoptSubmit = adoptForm.querySelector("button");
let selectedPet = "";

for (const card of cards) {
    card.addEventListener("click", () => {
        for (const other of cards) {
            other.classList.toggle("selected", other === card);
        }
        selectedPet = card.dataset.pet;
    });
}

adoptSubmit.disabled = true;
loadAccount(false).then(({ pet }) => {
    if (pet) {
        location.replace("dashboard.html");
        return;
    }
    adoptSubmit.disabled = false;
}).catch(showError);

adoptForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const message = document.getElementById("adoption-message");
    if (!selectedPet) {
        message.textContent = "Please choose a pet first!";
        return;
    }
    adoptSubmit.disabled = true;
    try {
        const name = document.getElementById("pet-name").value.trim();
        await api("adopt", { type: selectedPet, name });
        location.replace("dashboard.html");
    } catch (error) {
        message.textContent = error.message;
        adoptSubmit.disabled = false;
    }
});
