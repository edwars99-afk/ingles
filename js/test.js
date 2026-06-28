(function () {
  if (!sessionStorage.getItem("authKey") || sessionStorage.getItem("authVerified") !== "true") {
    sessionStorage.removeItem("authKey");
    sessionStorage.removeItem("authVerified");
    window.location.href = "index.html";
  }
})();
