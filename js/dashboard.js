loadAccount().then(({ pet }) => {
    const currentXP = pet.xp % 100;
    document.getElementById("pet-name").textContent = pet.pet_name;
    document.getElementById("pet-type").textContent = pet.pet_type;
    document.getElementById("pet-level").textContent = pet.level;
    document.getElementById("pet-xp").textContent = currentXP + " / 100";
    document.getElementById("xp-progress-fill").style.width = currentXP + "%";
    document.getElementById("pet-coins").textContent = pet.coins;
    document.getElementById("pet-happiness").textContent = pet.happiness + "%";
    const image = document.getElementById("pet-image");
    image.src = petImage(pet);
    image.alt = pet.pet_type + " virtual pet";
}).catch(showError);
