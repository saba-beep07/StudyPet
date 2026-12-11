async function renderProgress() {
    const { pet, completedTasks, history, studyMinutes } = await api("progress");
    if (!pet) {
        location.replace("adopt.html");
        return;
    }
    document.getElementById("completed-tasks").textContent = completedTasks;
    document.getElementById("completed-sessions").textContent = history.length;
    document.getElementById("study-hours").textContent = (studyMinutes / 60).toFixed(2) + " Hours";

    const studyDays = new Set(history.map(entry => new Date(entry.date).toDateString()));
    const currentDate = new Date();
    if (!studyDays.has(currentDate.toDateString())) {
        currentDate.setDate(currentDate.getDate() - 1);
    }
    let streak = 0;
    while (studyDays.has(currentDate.toDateString())) {
        streak++;
        currentDate.setDate(currentDate.getDate() - 1);
    }
    document.getElementById("study-streak").textContent = streak + (streak === 1 ? " Day" : " Days");

    const weekStart = new Date();
    weekStart.setHours(0, 0, 0, 0);
    weekStart.setDate(weekStart.getDate() - (weekStart.getDay() + 6) % 7);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);

    const weeklyMinutes = Array(7).fill(0);
    for (const entry of history) {
        const day = new Date(entry.date);
        if (day >= weekStart && day < weekEnd) {
            weeklyMinutes[(day.getDay() + 6) % 7] += entry.minutes;
        }
    }
    const maxMinutes = Math.max(...weeklyMinutes, 1);
    weeklyMinutes.forEach((minutes, index) => {
        const bar = document.getElementById("day-" + index);
        bar.style.height = Math.max(2, minutes / maxMinutes * 100) + "%";
        bar.title = minutes + " study minutes";
        bar.querySelector("span").textContent += " (" + minutes + "m)";
    });

    document.getElementById("total-xp").textContent = pet.xp + " XP";
    document.getElementById("pet-level").textContent = pet.level;
    document.getElementById("available-coins").textContent = pet.coins;
    document.getElementById("next-level-xp").textContent = (100 - pet.xp % 100) + " XP";
}

renderProgress().catch(showError);
