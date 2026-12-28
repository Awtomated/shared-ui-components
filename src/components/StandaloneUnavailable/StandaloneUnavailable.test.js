import { render, screen } from "@testing-library/react";
import StandaloneUnavailable from "./StandaloneUnavailable";

it("names the app that only works inside the main application", () => {
  const { container } = render(<StandaloneUnavailable moduleName="Notes" />);
  expect(screen.getByRole("heading", { name: "404" })).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Page Not Available !!" })).toBeInTheDocument();
  expect(screen.getByText(/isn't available here\. Notes features can only be accessed/)).toBeInTheDocument();
  expect(container.querySelector("svg")).not.toBeNull();
});
