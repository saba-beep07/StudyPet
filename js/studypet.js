async function api(path, data) {
    const options = data === undefined ? {} : {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
    };
    let response;
    try {
        response = await fetch("/api/" + path, options);
    } catch {
        throw new Error("Could not reach StudyPet. Check that the server is running.");
    }
    const result = await response.json().catch(() => ({}));
    if (!response.ok) {
        if (response.status === 401 && path !== "login") {
            location.replace("login.html");
        }
        throw new Error(result.error || "StudyPet could not complete the request.");
    }
    return result;
}

async function loadAccount(needsPet = true) {
    const account = await api("account");
    if (needsPet && !account.pet) {
        location.replace("adopt.html");
        throw new Error("Adopt a pet to continue.");
    }
    return account;
}

function showError(error) {
    let message = document.getElementById("page-error");
    if (!message) {
        message = document.createElement("p");
        message.id = "page-error";
        message.setAttribute("role", "alert");
        document.querySelector("main").prepend(message);
    }
    message.textContent = error.message;
}

function petImage(pet) {
    const stage = pet.level >= 10 ? "evolved" : pet.level >= 5 ? "young" : "baby";
    return "images/" + pet.pet_type.toLowerCase() + "-" + stage + ".png";
}

const navigation = document.querySelector("nav[data-account]");
if (navigation) {
    const logout = document.createElement("button");
    logout.type = "button";
    logout.textContent = "Log Out";
    logout.addEventListener("click", async () => {
        logout.disabled = true;
        try {
            await api("logout", {});
            location.replace("login.html");
        } catch (error) {
            showError(error);
            logout.disabled = false;
        }
    });
    navigation.append(logout);
}

if (navigation) {
    window.addEventListener("pageshow", event => {
        if (event.persisted) location.reload();
    });
}
