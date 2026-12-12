# Randa — Scientific Calculator

A polished scientific calculator that runs entirely in the browser. No build step, no dependencies, no tracking — open `index.html` and calculate.

## Features

- Full scientific functions: `sin`, `cos`, `tan` and their inverses, `ln`, `log`, `eˣ`, `√`, `x²`, `xʸ`, `|x|`, factorial `n!`, percent, constants `π` and `e`
- DEG / RAD angle modes
- Live result preview as you type
- Implicit multiplication: `2(3+4)`, `2π`, `(2)(3)`
- Memory keys: `MC`, `MR`, `M+`, `M−`, plus `Ans` for the last result
- Calculation history with one-tap reuse (stored only in your browser)
- Full keyboard support: digits, operators, `Enter` to calculate, `Backspace`, `Esc` to clear
- Responsive layout for desktop and mobile

## Tech

Single static page: `index.html` + `style.css` + `app.js`, with the math engine in `calc.js` (tokenizer + shunting-yard evaluator, no `eval`).

## Tests

The engine is covered by Node's built-in test runner:

```bash
node --test test/
```

## Local use

Open `index.html` in any modern browser, or serve the folder:

```bash
python3 -m http.server 8000
# → http://localhost:8000
```
