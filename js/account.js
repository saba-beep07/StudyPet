const form = document.querySelector("#signup-form, #login-form");
const isSignup = form.id === "signup-form";
const submit = form.querySelector("button");
form.addEventListener("submit", async (event) => {
    event.preventDefault();
    submit.disabled = true;
    try {
        const fields = Object.fromEntries(new FormData(form));
        const account = await api(isSignup ? "signup" : "login", fields);
        location.replace(account.hasPet ? "dashboard.html" : "adopt.html");
    } catch (error) {
        showError(error);
        submit.disabled = false;
    }
});
