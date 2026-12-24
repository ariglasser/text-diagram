# Login

```diagram
# To see this as a picture, get text-diagram: https://github.com/ariglasser/text-diagram
lifeline Alice
lifeline Bob
Alice calls Bob : Login "login"
note "checks password" right of Login
Bob replies Alice "token"
```
