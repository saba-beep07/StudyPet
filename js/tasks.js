const taskForm = document.getElementById("task-form");
const taskList = document.getElementById("task-list");
let tasks = [];
let editingId = null;
const taskFields = ["title", "type", "priority", "date"];

async function refreshTasks() {
    ({ tasks } = await api("tasks"));
    displayTasks();
}

async function changeTask(button, task, action, payload = {}) {
    button.disabled = true;
    try {
        const result = await api("tasks/" + task.id + "/" + action, payload);
        if (action === "delete" && editingId === task.id) resetTaskForm();
        await refreshTasks();
        if (result.rewarded && tasks.every(entry => entry.completed)) {
            showCelebration();
        }
    } catch (error) {
        showError(error);
        button.disabled = false;
    }
}

function updateProgress() {
    const total = tasks.length;

    const completed = tasks.filter(function(task) {
        return task.completed;
    }).length;

    const percent = total === 0
        ? 0
        : Math.round((completed / total) * 100);

    document.getElementById("progress-count").textContent =
        completed + " of " + total + " tasks completed";

    document.getElementById("progress-percent").textContent =
        percent + "%";

    document.getElementById("study-progress-fill").style.width =
        percent + "%";

    document.getElementById("study-progress-track")
        .setAttribute("aria-valuenow", percent);

    const message = document.getElementById("progress-message");

    if (total === 0) {
         message.textContent =
             "Add a task to start tracking your progress.";
    } else if (percent === 100) {
        message.textContent =
            "All tasks completed. Excellent work!";
    } else if (percent >= 50) {
        message.textContent =
            "You're making great progress. Keep going.";
     } else {
        message.textContent =
            "Every completed task moves you forward.";
    }
}




function showCelebration() {
    const colors = [
        "#22D3EE", // Cyan
        "#8B5CF6", // Purple
        "#38BDF8", // Blue
        "#F472B6", // Pink
        "#A3E635"  // Lime
    ];

    const shapes = ["circle", "square", "diamond"];

    for (let i = 0; i < 60; i++) {
        const particle = document.createElement("span");

        const shape = shapes[
            Math.floor(Math.random() * shapes.length)
        ];

        particle.className =
            "tech-particle " + shape;

        particle.style.backgroundColor =
            colors[Math.floor(Math.random() * colors.length)];

        particle.style.left = Math.random() * 100 + "vw";
        particle.style.animationDelay =
            Math.random() * 0.7 + "s";

        particle.style.animationDuration =
            (2 + Math.random() * 2) + "s";

        document.body.appendChild(particle);

        setTimeout(function() {
            particle.remove();
        }, 5000);
    }
}

function displayTasks() {
    updateProgress();
    taskList.replaceChildren();

    if (tasks.length === 0) {
        const message = document.createElement("p");
        message.textContent = "No tasks yet. Add your first assignment!";
        taskList.append(message);
        return;
    }

    for (const task of tasks) {
        const card = document.createElement("div");
        const priority = task.priority || "Medium";
        const priorityClass = "priority-" + priority.toLowerCase();
        card.classList.add("task-item", priorityClass);

        const details = document.createElement("div");
        details.className = "task-details";
        const title = document.createElement("h3");
        title.textContent = task.title;
        const info = document.createElement("p");
        info.className = "task-info";
        info.textContent = "📚 " + task.type + "  •  📅 Due: " + task.date;
        const badge = document.createElement("span");
        badge.classList.add("priority-badge", priorityClass);
        badge.textContent = priority + " Priority";
        details.append(title, info, badge);

        const complete = document.createElement("button");
        complete.textContent = task.completed ? "Completed" : "Complete";
        complete.disabled = task.completed;
        if (task.completed) {
            card.classList.add("task-completed");
            title.style.textDecoration = "line-through";
        }
        complete.addEventListener("click", () => changeTask(complete, task, "complete"));

        const edit = document.createElement("button");
        edit.textContent = "Edit";
        edit.addEventListener("click", () => {
            editingId = task.id;
            for (const key of taskFields) {
                document.getElementById("task-" + key).value = task[key];
            }
            submit.textContent = "Save Task";
            cancelEdit.hidden = false;
            document.getElementById("task-title").focus();
        });

        const remove = document.createElement("button");
        remove.textContent = "Delete";
        remove.addEventListener("click", () => changeTask(remove, task, "delete"));
        card.append(details, complete, edit, remove);
        taskList.append(card);
    }
}

const submit = taskForm.querySelector('button[type="submit"]');
const cancelEdit = document.getElementById("cancel-edit");
cancelEdit.addEventListener("click", resetTaskForm);

function resetTaskForm() {
    taskForm.reset();
    editingId = null;
    submit.textContent = "+ Add Task";
    cancelEdit.hidden = true;
}

submit.disabled = true;
taskForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    submit.disabled = true;
    try {
        const task = {};
        for (const key of taskFields) {
            task[key] = document.getElementById("task-" + key).value.trim();
        }
        const path = editingId === null ? "tasks" : "tasks/" + editingId + "/edit";
        await api(path, task);
        resetTaskForm();
        await refreshTasks();
    } catch (error) {
        showError(error);
    } finally {
        submit.disabled = false;
    }
});

loadAccount().then(refreshTasks).then(() => {
    submit.disabled = false;
}).catch(showError);
