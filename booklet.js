function bookletOrder(n) {
    const P = Math.ceil(n / 4) * 4;
    const S = P / 4;
    const order = [];
    for (let i = 0; i < S; i++) {
        order.push(P - 2 * i <= n ? P - 2 * i : null);
        order.push(1 + 2 * i <= n ? 1 + 2 * i : null);
        order.push(2 + 2 * i <= n ? 2 + 2 * i : null);
        order.push(P - 1 - 2 * i <= n ? P - 1 - 2 * i : null);
    }
    return order;
}