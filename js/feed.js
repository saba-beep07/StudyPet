const foodOptions = document.getElementById("food-options");
const feedMessage = document.getElementById("feed-message");
const image = document.getElementById("feed-pet-image");

function showStats(coins, happiness) {
    document.getElementById("coins").textContent = coins;
    document.getElementById("happiness").textContent = happiness;
}

function foodCard(item, pet) {
    const card = document.createElement("div");
    card.className = "food-card";

    const emojis = new Map([["Apple", "🍎"], ["Carrot", "🥕"], ["Cake", "🍰"]]);
    const emoji = document.createElement("div");
    emoji.className = "food-emoji";
    emoji.textContent = emojis.get(item.item_name) || "🍽️";
    const title = document.createElement("h3");
    title.textContent = item.item_name;
    const cost = document.createElement("p");
    cost.textContent = "Cost: " + item.coin_cost + " coins";
    const gain = document.createElement("p");
    gain.textContent = "+" + item.happiness_increase + " Happiness";
    const button = document.createElement("button");
    button.textContent = "Feed " + item.item_name;
    button.addEventListener("click", async () => {
        const buttons = foodOptions.querySelectorAll("button");
        buttons.forEach(control => { control.disabled = true; });
        try {
            const result = await api("feed", { itemId: item.item_id });
            showStats(result.coins, result.happiness);
            feedMessage.textContent = pet.pet_name + " enjoyed the food! Happiness increased.";
            image.animate(
                [{ transform: "scale(1)" }, { transform: "scale(1.15) translateY(-15px)" },
                    { transform: "scale(1)" }],
                { duration: 600, easing: "ease-in-out" }
            );
        } catch (error) {
            feedMessage.textContent = error.message;
        } finally {
            buttons.forEach(control => { control.disabled = false; });
        }
    });
    card.append(emoji, title, cost, gain, button);
    return card;
}

async function loadFood() {
    const { pet } = await loadAccount();
    const { items } = await api("food");
    document.getElementById("feed-pet-name").textContent = pet.pet_name;
    image.src = petImage(pet);
    image.alt = pet.pet_type + " virtual pet";
    showStats(pet.coins, pet.happiness);
    foodOptions.append(...items.map(item => foodCard(item, pet)));
}

loadFood().catch(showError);
