import{c as e}from"./data-DIC_qtAI.js";const t=[{id:"c1",title:"Meet the café",markdown:`# Meet the café

A small café keeps three tables. **menu** lists what it sells, **customers** lists the regulars who signed up for its loyalty card, and **orders** has one row for every item sold in March 2026.

You don't need to install anything. Every example in this book has a **Run in SQL** button: it opens the SQL lab beside the page, already connected to the café's data, and runs the query.

## Look at a whole table

\`\`\`sql
SELECT * FROM menu;
\`\`\`

\`SELECT *\` means "every column". The result has twelve rows: one for each thing on the menu, with its category and price.

## Ask for the columns you need

\`\`\`sql
SELECT item, price
FROM menu;
\`\`\`

Naming columns keeps results narrow and makes the query say what it's for.

## Just a few rows

The orders table is long. \`LIMIT\` shows the first rows only, which is the polite way to peek at a big table.

\`\`\`sql
SELECT *
FROM orders
LIMIT 10;
\`\`\`

Some orders have an empty \`customer_id\`. Those are walk-in customers without a loyalty card. In SQL an empty value is called \`NULL\`, and you'll meet it again in chapter 3.

> **Try it:** change the query to show the first 20 customers, with only their name and neighbourhood.
`},{id:"c2",title:"Filtering and sorting",markdown:"# Filtering and sorting\n\n`WHERE` keeps the rows that match a condition. `ORDER BY` puts them in order.\n\n## Rows that match\n\n```sql\nSELECT item, price\nFROM menu\nWHERE category = 'Coffee';\n```\n\nText goes in single quotes. Numbers don't:\n\n```sql\nSELECT item, price\nFROM menu\nWHERE price >= 3.5\nORDER BY price DESC;\n```\n\n`DESC` sorts from largest to smallest; `ASC` (the default) goes the other way.\n\n## Several conditions\n\n`AND` needs both conditions to be true, `OR` needs either. `IN` is a short way to write several `OR`s.\n\n```sql\nSELECT name, neighbourhood, joined\nFROM customers\nWHERE neighbourhood IN ('Harbour', 'Riverside')\n  AND joined >= '2025-07-01'\nORDER BY joined;\n```\n\nDates are stored as text in the form `YYYY-MM-DD`, so comparing them as text works: `'2025-07-01'` comes before `'2025-12-24'`.\n\n## Patterns\n\n`LIKE` matches text with wildcards: `%` means \"anything\".\n\n```sql\nSELECT order_id, item_id, qty, ordered_at\nFROM orders\nWHERE ordered_at LIKE '2026-03-14%'\nORDER BY ordered_at;\n```\n\nThat's every order on 14 March.\n\n> **Try it:** find the orders placed before 9 in the morning. Hint: the time starts at character 12 of `ordered_at`, so `substr(ordered_at, 12, 2) < '09'` keeps them.\n"},{id:"c3",title:"Counting and adding up",markdown:'# Counting and adding up\n\nAggregate functions turn many rows into one number: `COUNT`, `SUM`, `AVG`, `MIN` and `MAX`.\n\n```sql\nSELECT COUNT(*) AS orders,\n       SUM(qty) AS items_sold,\n       MIN(ordered_at) AS first_order,\n       MAX(ordered_at) AS last_order\nFROM orders;\n```\n\n`AS` gives a result column a readable name.\n\n## One number per group\n\n`GROUP BY` splits the rows into groups and runs the aggregate once for each.\n\n```sql\nSELECT item_id, SUM(qty) AS sold\nFROM orders\nGROUP BY item_id\nORDER BY sold DESC;\n```\n\n## Filtering groups\n\n`WHERE` filters rows before grouping. `HAVING` filters the groups afterwards:\n\n```sql\nSELECT customer_id, COUNT(*) AS visits\nFROM orders\nWHERE customer_id IS NOT NULL\nGROUP BY customer_id\nHAVING COUNT(*) >= 18\nORDER BY visits DESC;\n```\n\nNotice `IS NOT NULL`. `NULL` means "unknown", so `customer_id = NULL` is never true: you always test it with `IS NULL` or `IS NOT NULL`.\n\n```sql\nSELECT COUNT(*) AS walk_in_orders\nFROM orders\nWHERE customer_id IS NULL;\n```\n\n> **Try it:** how many orders did the café take on each day? Group by `substr(ordered_at, 1, 10)`.\n'},{id:"c4",title:"Joining the tables",markdown:`# Joining the tables

The orders table only stores an \`item_id\`. To see what was sold and what it earned, join it to the menu.

\`\`\`sql
SELECT o.order_id, m.item, o.qty, m.price, o.qty * m.price AS amount
FROM orders AS o
JOIN menu AS m ON m.item_id = o.item_id
LIMIT 15;
\`\`\`

\`o\` and \`m\` are short names (aliases) so the query stays readable.

## Revenue by category

\`\`\`sql
SELECT m.category,
       SUM(o.qty * m.price) AS revenue,
       COUNT(*) AS orders
FROM orders AS o
JOIN menu AS m ON m.item_id = o.item_id
GROUP BY m.category
ORDER BY revenue DESC;
\`\`\`

## Keeping rows that have no match

An inner \`JOIN\` drops orders whose customer is unknown. A \`LEFT JOIN\` keeps every order and fills the missing side with \`NULL\`. \`COALESCE\` swaps that \`NULL\` for a label.

\`\`\`sql
SELECT COALESCE(c.neighbourhood, 'Walk-in') AS neighbourhood,
       ROUND(SUM(o.qty * m.price), 2) AS revenue
FROM orders AS o
JOIN menu AS m ON m.item_id = o.item_id
LEFT JOIN customers AS c ON c.customer_id = o.customer_id
GROUP BY 1
ORDER BY revenue DESC;
\`\`\`

## Who are the best customers?

\`\`\`sql
SELECT c.name, c.neighbourhood,
       COUNT(*) AS orders,
       ROUND(SUM(o.qty * m.price), 2) AS spent
FROM orders AS o
JOIN customers AS c ON c.customer_id = o.customer_id
JOIN menu AS m ON m.item_id = o.item_id
GROUP BY c.customer_id
ORDER BY spent DESC
LIMIT 5;
\`\`\`

> **Try it:** which item earns the most in each category? Start from the revenue-by-category query and group by item too.
`}],o={title:"Questions for a Café",author:"Learning Engine",description:"SQL from your first SELECT to joins, using a café's menu, customers and orders.",chapters:t,datasets:e()};export{o as default};
