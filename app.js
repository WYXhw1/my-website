// 全局变量
let db;
const correctSqlMap = {
    basic1: "SELECT s.name, sc.score FROM student s INNER JOIN score sc ON s.id=sc.sid WHERE sc.subject='数学';",
    basic2: "SELECT s.name, sc.score FROM student s LEFT JOIN score sc ON s.id=sc.sid WHERE sc.subject='英语';",
    adv1: "SELECT c.cname, s.name FROM student s RIGHT JOIN score sc ON s.id=sc.sid RIGHT JOIN course c ON sc.cid=c.cid;",
    chal1: "SELECT s.name, s.grade, sc.score FROM student s INNER JOIN score sc ON s.id=sc.sid INNER JOIN course c ON sc.cid=c.cid WHERE c.cname='Python' AND sc.score>=80;"
};
const sceneDescMap = {
    basic1: "需求：用内连接查询所有学生的姓名及对应的数学成绩（仅显示有数学成绩的学生）",
    basic2: "需求：用左连接查询所有学生的姓名及对应的英语成绩（包含无英语成绩的学生，成绩显示NULL）",
    adv1: "需求：用右连接查询所有课程的名称及对应的选课学生姓名（包含暂无学生选课的课程）",
    chal1: "需求：用三表连接（学生表+成绩表+课程表）查询选修Python课程且分数≥80分的学生姓名、年级及分数"
};

// 页面加载后初始化（兼容initSqlJs加载）
document.addEventListener('DOMContentLoaded', async function() {
    try {
        // 稳定加载sql.js引擎
        const SQL = await initSqlJs({
            locateFile: file => `https://cdn.jsdelivr.net/npm/sql.js@1.10.3/dist/${file}`
        });
        db = new SQL.Database();
        initDatabase();
        console.log("✅ 数据库初始化成功");
        bindEvents();
    } catch (error) {
        showError(`❌ 初始化失败：${error.message}（请检查网络）`);
        console.error("初始化错误：", error);
    }
});

// 初始化数据库
function initDatabase() {
    const initSql = `
        DROP TABLE IF EXISTS score;
        DROP TABLE IF EXISTS course;
        DROP TABLE IF EXISTS student;

        CREATE TABLE student (
            id INT PRIMARY KEY,
            name VARCHAR(20) NOT NULL,
            grade VARCHAR(10) NOT NULL
        );
        INSERT INTO student VALUES 
            (2023001, '张三', '高一'),
            (2023002, '李四', '高二'),
            (2023003, '王五', '高一'),
            (2023004, '赵六', '高三');

        CREATE TABLE course (
            cid INT PRIMARY KEY,
            cname VARCHAR(30) NOT NULL
        );
        INSERT INTO course VALUES 
            (1, '数学'), (2, '英语'), (3, 'Python'), (4, 'Java');

        CREATE TABLE score (
            sid INT,
            cid INT,
            subject VARCHAR(20) NOT NULL,
            score INT,
            FOREIGN KEY (sid) REFERENCES student(id),
            FOREIGN KEY (cid) REFERENCES course(cid)
        );
        INSERT INTO score VALUES 
            (2023001, 1, '数学', 90),
            (2023001, 2, '英语', 85),
            (2023002, 1, '数学', 78),
            (2023002, 3, 'Python', 92),
            (2023003, 3, 'Python', 75),
            (2023004, 2, '英语', 60);
    `;
    db.run(initSql);
}

// 绑定事件
function bindEvents() {
    document.getElementById("loadSceneBtn").onclick = loadScene;
    document.getElementById("runBtn").onclick = runQuery;
    document.getElementById("exportBtn").onclick = exportResult;
    document.getElementById("resetBtn").onclick = resetData;
}

// 加载场景
function loadScene() {
    const scene = document.getElementById("sceneSelect").value;
    document.getElementById("sceneDesc").textContent = sceneDescMap[scene];
    clearAll();
}

// 执行查询（核心：新增语法规则校验+自动捕获错误）
function runQuery() {
    const sql = document.getElementById("sqlInput").value.trim();
    const scene = document.getElementById("sceneSelect").value;
    const correctSql = correctSqlMap[scene];

    // 1. 空值校验
    if (!sql) {
        showError("⚠️ 请先输入SQL语句！");
        return;
    }

    // 2. 新增：核心语法规则校验（覆盖常见错误）
    // 校验1：JOIN必须搭配ON
    if (sql.match(/\bINNER JOIN|LEFT JOIN|RIGHT JOIN\b/i) && !sql.includes("ON")) {
        showError("❌ 语法错误：JOIN（内连接/左连接/右连接）必须配合ON指定关联条件！");
        document.getElementById("userResult").innerHTML = "";
        document.getElementById("correctResult").innerHTML = "";
        return;
    }
    // 校验2：字符串必须用单/双引号包裹（针对WHERE条件中的字符串）
    const strPattern = /WHERE\s+[^=]+=\s*([a-zA-Z\u4e00-\u9fa5]+)\s*/i;
    const strMatch = sql.match(strPattern);
    if (strMatch && strMatch[1] && !strMatch[1].startsWith("'") && !strMatch[1].startsWith('"')) {
        showError(`❌ 语法错误：字符串值"${strMatch[1]}"必须用单/双引号包裹！`);
        document.getElementById("userResult").innerHTML = "";
        document.getElementById("correctResult").innerHTML = "";
        return;
    }

    try {
        // 3. 执行用户SQL
        const userResult = db.exec(sql);
        // 4. 执行正确SQL
        const correctResult = db.exec(correctSql);
        
        // 5. 渲染结果
        document.getElementById("userResult").innerHTML = renderTable(userResult);
        document.getElementById("correctResult").innerHTML = renderTable(correctResult);
        clearError(); // 清空错误提示
    } catch (error) {
        // 6. 自动提示执行/逻辑错误
        showError(`❌ 执行失败：${error.message}`);
        document.getElementById("userResult").innerHTML = "";
        document.getElementById("correctResult").innerHTML = "";
    }
}

// 渲染表格
function renderTable(result) {
    if (!result || result.length === 0) {
        return `<div class="text-center text-muted py-3">暂无查询结果</div>`;
    }
    const data = result[0];
    let table = `
        <table class="table table-bordered table-sm w-100">
            <thead class="table-light">
                <tr>${data.columns.map(col => `<th class="text-center">${col}</th>`).join('')}</tr>
            </thead>
            <tbody>
    `;
    if (data.values.length === 0) {
        table += `<tr><td colspan="${data.columns.length}" class="text-center text-muted">暂无数据</td></tr>`;
    } else {
        data.values.forEach(row => {
            table += `<tr>${row.map(cell => `<td class="text-center">${cell ?? "NULL"}</td>`).join('')}</tr>`;
        });
    }
    table += `</tbody></table>`;
    return table;
}

// 显示错误
function showError(msg) {
    document.getElementById("sqlError").textContent = msg;
}

// 清空错误
function clearError() {
    document.getElementById("sqlError").textContent = "";
}

// 清空所有
function clearAll() {
    document.getElementById("sqlInput").value = "";
    clearError();
    document.getElementById("userResult").innerHTML = "";
    document.getElementById("correctResult").innerHTML = "";
}

// 导出Excel
function exportResult() {
    const table = document.querySelector("#userResult table");
    if (!table) {
        alert("⚠️ 暂无可导出的查询结果！");
        return;
    }
    try {
        const wb = XLSX.utils.table_to_book(table);
        XLSX.writeFile(wb, `MySQL查询结果_${new Date().getTime()}.xlsx`);
        alert("✅ 结果已成功导出为Excel！");
    } catch (error) {
        alert(`❌ 导出失败：${error.message}`);
    }
}

// 重置数据
function resetData() {
    if (confirm("⚠️ 确定要重置数据吗？重置后将恢复初始状态！")) {
        try {
            initDatabase();
            clearAll();
            alert("✅ 数据重置成功！");
        } catch (error) {
            alert(`❌ 重置失败：${error.message}`);
        }
    }
}